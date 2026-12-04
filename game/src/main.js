// Farlight Survey — game loop, screens, HUD and mission rules.
// One job: own the state machine (title / play / won / lost) and drive it.
import { MISSION, SECTOR_NAME, SHIP_NAME, STATION_NAME } from './config.js';
import { buildSector, homeStation, stepSector } from './world.js';
import { makeShip, stepShip, shipSpeed, distanceTo } from './ship.js';
import { attachInput, clearPresses, makeInput } from './input.js';
import { doScan, makeSurvey, nearestSurveyable, stepSurvey, tryStartSurvey } from './scan.js';
import { logEntry, makeLog } from './log.js';
import { makeAudio, playAlarm, playDiscovery, playDock, playScan, unlockAudio } from './audio.js';
import { makeNebulae, makeStars, renderWorld } from './render.js';
import { stageShot } from './shots.js';

const SEED = 20261204;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const el = (id) => document.getElementById(id);
const hud = {
  fuel: el('fuel-fill'), fuelText: el('fuel-text'),
  sol: el('sol'), credits: el('credits'), data: el('data'),
  surveys: el('surveys'), hull: el('hull'),
  log: el('log-entries'), prompt: el('prompt'),
  banner: el('banner'), bannerTitle: el('banner-title'), bannerText: el('banner-text'),
  surveyBar: el('survey-bar'), surveyFill: el('survey-fill'),
  title: el('title-screen'), end: el('end-screen'),
  endTitle: el('end-title'), endText: el('end-text'), endStats: el('end-stats'),
  status: el('status'),
};

function freshState() {
  const sector = buildSector(SEED);
  const station = homeStation(sector);
  const ship = makeShip(station.x + 120, station.y + 90);
  return {
    sector, station, ship,
    stars: makeStars(SEED, 1200),
    nebulae: makeNebulae(SEED),
    particles: [],
    survey: makeSurvey(),
    log: makeLog(),
    audio: makeAudio(),
    game: { elapsed: 0, sol: 1, credits: MISSION.startCredits, data: 0, surveys: 0, docked: false },
    screen: 'title',
    bannerUntil: 0,
    time: 0,
    paused: false,
    staged: false,
    lowFuelWarned: false,
  };
}

let state = freshState();

function showBanner(title, text, seconds) {
  hud.bannerTitle.textContent = title;
  hud.bannerText.textContent = text;
  hud.banner.classList.remove('hidden');
  state.bannerUntil = state.time + seconds;
}

function updateHud() {
  const { ship, game } = state;
  const fuelPct = Math.round((ship.fuel / MISSION.maxFuel) * 100);
  hud.fuel.style.width = `${fuelPct}%`;
  hud.fuel.classList.toggle('low', fuelPct <= 25);
  hud.fuelText.textContent = `FUEL ${fuelPct}%`;
  hud.sol.textContent = `SOL ${game.sol} / ${MISSION.totalSols}`;
  hud.credits.textContent = `${game.credits} cr`;
  hud.data.textContent = `${game.data} data`;
  hud.surveys.textContent = `${game.surveys} / ${MISSION.goalSurveys} surveyed`;
  hud.hull.textContent = `HULL ${Math.round(ship.hull)}%`;
  hud.log.innerHTML = state.log.entries.slice(-7).map((e) => {
    const cls = e.kind === 'discovery' ? 'log-discovery' : e.kind === 'warn' ? 'log-warn' : '';
    return `<div class="log-line ${cls}">SOL ${e.sol} — ${escapeHtml(e.text)}</div>`;
  }).join('');
  hud.status.textContent = `Sol ${game.sol} of ${MISSION.totalSols}. ${game.credits} credits, ${game.surveys} surveys, fuel ${fuelPct} percent.`;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function setPrompt(text) {
  hud.prompt.textContent = text || '';
}

function endMission(won, title, text) {
  state.screen = won ? 'won' : 'lost';
  hud.endTitle.textContent = title;
  hud.endText.textContent = text;
  hud.endStats.textContent = `${gameStatsLine()}`;
  hud.end.classList.remove('hidden');
  hud.title.classList.add('hidden');
  if (won) playDiscovery(state.audio);
}

function gameStatsLine() {
  const g = state.game;
  return `Credits ${g.credits} · ${g.surveys} worlds surveyed · ${g.data} data · Sol ${g.sol} of ${MISSION.totalSols}`;
}

function startMission(quiet) {
  state.screen = 'play';
  hud.title.classList.add('hidden');
  hud.end.classList.add('hidden');
  unlockAudio(state.audio);
  if (!quiet) {
    logEntry(state.log, 1, `Launched from ${STATION_NAME} aboard ${SHIP_NAME}. Chart the Reach, surveyor.`, 'info');
    logEntry(state.log, 1, `Goal: ${MISSION.goalCredits} credits or ${MISSION.goalSurveys} surveys before Sol ${MISSION.totalSols} ends.`, 'info');
  }
}

function restartMission() {
  state = freshState();
  input.anyKey = false;
  hud.end.classList.add('hidden');
  hud.title.classList.remove('hidden');
  updateHud();
}

function worldFromScreen(px, py) {
  return { x: px - 640 + state.ship.x, y: py - 360 + state.ship.y };
}

const input = makeInput();
attachInput(input, canvas, worldFromScreen);

function handleClick() {
  if (!input.clickWorld) return;
  if (state.screen !== 'play') return;
  const { x, y } = input.clickWorld;
  const click = input.click;
  // Clicked a body? Fly to it. Clicked the station? Fly to dock.
  let best = null;
  let bestD = 70;
  for (const body of state.sector.bodies) {
    const sx = body.x - state.ship.x + 640;
    const sy = body.y - state.ship.y + 360;
    const d = Math.hypot(sx - click.x, sy - click.y);
    if (d < bestD) { best = body; bestD = d; }
  }
  const st = state.station;
  const ssx = st.x - state.ship.x + 640;
  const ssy = st.y - state.ship.y + 360;
  if (Math.hypot(ssx - click.x, ssy - click.y) < 70) {
    state.ship.target = { x: st.x, y: st.y, station: true };
    setPrompt(`Autopilot: docking at ${STATION_NAME}.`);
    return;
  }
  if (best) {
    state.ship.target = { x: best.x, y: best.y, body: best };
    setPrompt(`Autopilot: flying to ${best.name} (${best.system}).`);
    return;
  }
  state.ship.target = { x, y };
  setPrompt('Autopilot: flying to charted point.');
}

function stepGame(dt) {
  const { ship, sector, survey, log, game, audio } = state;
  game.elapsed += dt;
  game.sol = 1 + Math.floor(game.elapsed / MISSION.solSeconds);
  stepSector(sector, dt);

  // Keep an autopilot target glued to a moving body.
  if (ship.target && ship.target.body) {
    ship.target.x = ship.target.body.x;
    ship.target.y = ship.target.body.y;
  }

  // Docking: slow and close to the station refuels for credits.
  const stationDist = distanceTo(ship, state.station);
  const slow = shipSpeed(ship) < 60;
  const wasDocked = game.docked;
  game.docked = stationDist < state.station.radius + 50 && slow && state.screen === 'play';
  if (game.docked && !wasDocked) {
    playDock(audio);
    logEntry(log, game.sol, `Docked at ${STATION_NAME}. Refuelling.`, 'info');
  }
  if (game.docked) {
    const want = MISSION.refuelRate * dt;
    const affordable = Math.min(want, game.credits / MISSION.refuelCostPerUnit);
    const add = Math.min(affordable, MISSION.maxFuel - ship.fuel);
    ship.fuel += add;
    game.credits -= add * MISSION.refuelCostPerUnit;
    game.credits = Math.max(0, Math.round(game.credits * 10) / 10);
    if (ship.fuel >= MISSION.maxFuel) setPrompt(`${STATION_NAME}: tanks full. Fly out and survey.`);
  }

  stepShip(ship, input, dt);

  // Exhaust particles while thrusting.
  if (ship.thrusting) {
    for (let i = 0; i < 2; i += 1) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 14 + (Math.random() - 0.5) * 6,
        y: ship.y - Math.sin(ship.angle) * 14 + (Math.random() - 0.5) * 6,
        vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
        life: 0.5, maxLife: 0.5, size: 2.5, color: '#ffb37a',
      });
    }
  }
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Scan.
  if (input.scanPressed) {
    const found = doScan(survey, sector, ship);
    if (found.length > 0) {
      playScan(audio);
      for (const body of found) {
        logEntry(log, game.sol, `Charted ${body.name} (${body.system}) — ${body.resourceLabel} detected.`, 'scan');
      }
      showBanner('SCAN COMPLETE', found.map((b) => `${b.name} · ${b.resourceLabel}`).join('  —  '), 3);
    } else {
      playScan(audio);
      setPrompt('Scan: nothing new in range. Fly further out.');
    }
  }

  // Survey.
  if (input.surveyPressed) {
    const started = tryStartSurvey(survey, sector, ship);
    if (started) setPrompt(`Surveying ${started.name}… hold position.`);
    else if (!survey.surveying) setPrompt('No surveyable world in range — fly closer.');
  }
  const done = stepSurvey(survey, ship, dt);
  if (done && done !== 'aborted') {
    game.credits += done.credits;
    game.data += 1;
    game.surveys += 1;
    playDiscovery(audio);
    logEntry(log, game.sol, `Surveyed ${done.name}: ${done.amount} ${done.resourceUnit} ${done.resourceLabel} — +${done.credits} cr.`, 'discovery');
    logEntry(log, game.sol, done.discovery, 'flavour');
    showBanner(`DISCOVERY — ${done.name.toUpperCase()}`, done.discovery, 4.5);
  } else if (done === 'aborted') {
    logEntry(log, game.sol, 'Survey interrupted — drifted out of range.', 'warn');
    setPrompt('Survey interrupted. Hold still next time.');
  }
  if (survey.surveying) {
    hud.surveyBar.classList.remove('hidden');
    hud.surveyFill.style.width = `${Math.round(survey.surveyProgress * 100)}%`;
  } else {
    hud.surveyBar.classList.add('hidden');
  }

  // Context prompt.
  if (!game.docked && !survey.surveying) {
    const near = nearestSurveyable(sector, ship);
    if (near) setPrompt(`Press E to survey ${near.name} (${near.resourceLabel}, ${near.credits} cr).`);
    else if (!ship.target) setPrompt('WASD / arrows to thrust · click a world to autopilot · SPACE to scan.');
  }

  // Low fuel warning.
  if (ship.fuel <= 20 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    playAlarm(audio);
    logEntry(log, game.sol, 'WARNING — fuel below 20%. Return to Port Vireo to refuel.', 'warn');
  }
  if (ship.fuel > 30) state.lowFuelWarned = false;

  // Win / lose. Staged screenshot scenes hold their moment instead of
  // ending the mission the instant the live loop takes over.
  if (!state.staged) {
    if (game.credits >= MISSION.goalCredits || game.surveys >= MISSION.goalSurveys) {
      endMission(true, 'SECTOR CHARTED', `The Reach is mapped and the holds are full. ${SHIP_NAME} returns to ${STATION_NAME} a legend.`);
    } else if (ship.fuel <= 0 && shipSpeed(ship) < 5) {
      endMission(false, 'ADRIFT', 'Tanks dry, drifting between the stars. A rescue tug is on its way — the survey ends here.');
    } else if (game.sol > MISSION.totalSols) {
      endMission(false, 'MISSION WINDOW CLOSED', `Sol ${MISSION.totalSols} has passed. The charter expired with ${game.credits} credits banked.`);
    }
  }

  if (state.time > state.bannerUntil) hud.banner.classList.add('hidden');
}

function resizeCanvas() {
  const w = Math.min(window.innerWidth, 1280);
  const h = Math.min(window.innerHeight, 720);
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (input.anyKey && state.screen === 'title') startMission();
  if (state.screen === 'play' && !state.paused) stepGame(dt);
  handleClick();
  clearPresses(input);
  renderWorld(ctx, state, state.time);
  updateHud();
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR' && (state.screen === 'won' || state.screen === 'lost')) restartMission();
  if (event.code === 'KeyP' && state.screen === 'play') state.paused = !state.paused;
  if (event.code === 'Enter' && state.screen === 'title') startMission();
});
el('launch-btn').addEventListener('click', () => startMission());
el('restart-btn').addEventListener('click', () => restartMission());

// Screenshot scenes: ?shot=cover|flight|discovery|map plays the real rules forward.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const screen = stageShot(shot, state);
  if (screen === 'play') {
    startMission(true);
    if (state.pendingBanner) {
      showBanner(state.pendingBanner.title, state.pendingBanner.text, 4.5);
    }
  } else updateHud();
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);
updateHud();
requestAnimationFrame(frame);
