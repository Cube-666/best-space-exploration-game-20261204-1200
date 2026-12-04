// Farlight Survey — screenshot scenes behind ?shot=cover|flight|discovery.
// One job: play the real rules forward with an autopilot so each frame is a
// genuine moment of the game, from the same seed every time.
import { MISSION } from './config.js';
import { stepSector } from './world.js';
import { autopilotSteering, distanceTo, stepShip } from './ship.js';
import { doScan, stepSurvey, tryStartSurvey } from './scan.js';
import { logEntry } from './log.js';

const STEP = 1 / 60;
const COVER_SECONDS = 6;
const FLIGHT_SECONDS = 34;
const DISCOVERY_SECONDS = 150;

/** Pick the richest un-surveyed body the ship can still reach and fly to it. */
function chooseTarget(state) {
  let best = null;
  let bestScore = -1;
  for (const body of state.sector.bodies) {
    if (body.surveyed) continue;
    const d = distanceTo(state.ship, body);
    // Work outward: distance weighs far more than richness, so the ship
    // surveys its home systems first and only then flies further out.
    const score = body.credits / (1 + (d / 300) * (d / 300));
    if (score > bestScore) { bestScore = score; best = body; }
  }
  return best;
}

/** One fixed step of the real game, driven by the autopilot instead of keys. */
function autopilotStep(state, dt) {
  const { ship, sector, survey, log, game } = state;
  stepSector(sector, dt);
  // Low on fuel: fly home and dock to refuel, like a real player would.
  if (ship.fuel < 30 && !game.docked && !survey.surveying) {
    ship.target = { x: state.station.x, y: state.station.y, station: true };
  }
  // A lingered-at world is done: once the pause is over, let go of it.
  if (ship.target && ship.target.body && ship.target.body.surveyed
    && game.elapsed > (state.lingerUntil || 0)) {
    ship.target = null;
  }
  const stationDist = Math.hypot(ship.x - state.station.x, ship.y - state.station.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  game.docked = stationDist < state.station.radius + 50 && speed < 60;
  if (game.docked) {
    const want = MISSION.refuelRate * dt;
    const affordable = Math.min(want, game.credits / MISSION.refuelCostPerUnit);
    const add = Math.min(affordable, MISSION.maxFuel - ship.fuel);
    ship.fuel += add;
    game.credits = Math.max(0, Math.round((game.credits - add * MISSION.refuelCostPerUnit) * 10) / 10);
    if (ship.fuel >= MISSION.maxFuel - 0.5) ship.target = null;
  } else if (!ship.target && !survey.surveying) {
    const target = chooseTarget(state);
    if (target) ship.target = { x: target.x, y: target.y, body: target };
  }
  stepShip(ship, { up: false, down: false, left: false, right: false }, dt);
  // Scan whenever it is ready; the scan is what charts the map.
  if (survey.scanCooldown <= 0) {
    const found = doScan(survey, sector, ship);
    for (const body of found) {
      logEntry(log, game.sol, `Charted ${body.name} (${body.system}) — ${body.resourceLabel} detected.`, 'scan');
    }
    if (found.length > 0) {
      state.pendingBanner = { title: 'SCAN COMPLETE', text: found.map((b) => `${b.name} · ${b.resourceLabel}`).join('  —  ') };
    }
  }
  // Start a survey only once the ship has settled beside a body.
  if (!survey.surveying && speed < 50) {
    const near = state.sector.bodies.find((b) => !b.surveyed
      && Math.hypot(b.x - ship.x, b.y - ship.y) - b.radius < MISSION.surveyRange);
    if (near) {
      tryStartSurvey(survey, sector, ship);
      ship.target = null;
    }
  }
  const done = stepSurvey(survey, ship, dt);
  if (done && done !== 'aborted') {
    game.credits += done.credits;
    game.data += 1;
    game.surveys += 1;
    logEntry(log, game.sol, `Surveyed ${done.name}: ${done.amount} ${done.resourceUnit} ${done.resourceLabel} — +${done.credits} cr.`, 'discovery');
    logEntry(log, game.sol, done.discovery, 'flavour');
    state.pendingBanner = { title: `DISCOVERY — ${done.name.toUpperCase()}`, text: done.discovery };
    // Linger beside the find so the discovery frame shows the world itself.
    ship.target = { x: done.x, y: done.y, body: done };
    state.lingerUntil = game.elapsed + 8;
  } else if (done === 'aborted') {
    logEntry(log, game.sol, 'Survey interrupted — drifted out of range.', 'warn');
  }
  game.elapsed += dt;
  game.sol = 1 + Math.floor(game.elapsed / MISSION.solSeconds);
}

function runFor(state, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) autopilotStep(state, STEP);
}

/**
 * Stage the named scene and return which screen to draw over it.
 * cover: title over the home system, a few log lines already written.
 * flight: mid-flight toward a rich world, scan ring firing, log growing.
 * discovery: parked at a relic world, survey just completed, log full.
 * map: the ship holding between the Aureline and Korr systems, the two
 * suns and their worlds in one frame, charted and logged.
 */
export function stageShot(name, state) {
  if (name === 'flight' || name === 'discovery' || name === 'map') state.staged = true;
  if (name === 'flight') {
    logEntry(state.log, 1, 'Launched from Port Vireo aboard SS Kestrel. Chart the Reach, surveyor.', 'info');
    logEntry(state.log, 1, `Goal: ${MISSION.goalCredits} credits or ${MISSION.goalSurveys} surveys before Sol ${MISSION.totalSols} ends.`, 'info');
    runFor(state, FLIGHT_SECONDS);
    return 'play';
  }
  if (name === 'discovery') {
    logEntry(state.log, 1, 'Launched from Port Vireo aboard SS Kestrel. Chart the Reach, surveyor.', 'info');
    logEntry(state.log, 1, `Goal: ${MISSION.goalCredits} credits or ${MISSION.goalSurveys} surveys before Sol ${MISSION.totalSols} ends.`, 'info');
    runFor(state, DISCOVERY_SECONDS);
    return 'play';
  }
  if (name === 'map') {
    const { ship, sector, survey, log, game } = state;
    // Hold just off the Aureline star: sun, station and worlds in one frame.
    ship.x = 950;
    ship.y = 1900;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI * 0.75;
    logEntry(log, 1, 'Launched from Port Vireo aboard SS Kestrel. Chart the Reach, surveyor.', 'info');
    logEntry(log, 1, `Goal: ${MISSION.goalCredits} credits or ${MISSION.goalSurveys} surveys before Sol ${MISSION.totalSols} ends.`, 'info');
    const found = doScan(survey, sector, ship);
    for (const body of found) {
      logEntry(log, game.sol, `Charted ${body.name} (${body.system}) — ${body.resourceLabel} detected.`, 'scan');
    }
    return 'play';
  }
  runFor(state, COVER_SECONDS);
  return 'title';
}

export { autopilotSteering };
