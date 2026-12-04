// Farlight Survey — canvas rendering: stars, planets, ship, scan, minimap.
// One job: draw the sector and the ship so every frame reads as a place.
import { PALETTE, VIEW } from './config.js';
import { makeRng, range } from './random.js';

export function makeStars(seed, count) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: range(rng, 0, 6400),
      y: range(rng, 0, 4200),
      r: range(rng, 0.6, 2.2),
      tw: range(rng, 0, Math.PI * 2),
      layer: rng() < 0.5 ? 0.25 : 0.55,
    });
  }
  return stars;
}

export function makeNebulae(seed) {
  const rng = makeRng(seed ^ 0x51ab3d);
  const blobs = [];
  const colors = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
  for (let i = 0; i < 14; i += 1) {
    blobs.push({
      x: range(rng, 300, 6100),
      y: range(rng, 300, 3900),
      r: range(rng, 420, 900),
      color: colors[i % colors.length],
    });
  }
  return blobs;
}

function drawStarfield(ctx, stars, cam, time) {
  for (const s of stars) {
    // Stars sit fixed in world space; the camera pans across them.
    const x = s.x - cam.x + VIEW.width / 2;
    const y = s.y - cam.y + VIEW.height / 2;
    if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
    const alpha = 0.45 + 0.4 * Math.abs(Math.sin(time * 0.7 + s.tw));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#dfeaff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, blobs, cam) {
  for (const b of blobs) {
    const x = b.x - cam.x + VIEW.width / 2;
    const y = b.y - cam.y + VIEW.height / 2;
    if (x < -b.r || x > VIEW.width + b.r || y < -b.r || y > VIEW.height + b.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBody(ctx, body, cam, time) {
  const x = body.x - cam.x + VIEW.width / 2;
  const y = body.y - cam.y + VIEW.height / 2;
  if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
  const r = body.radius;
  // Orbit path.
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  // Ring for gas giants and a few others.
  if (body.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, body.colors[2]);
  g.addColorStop(0.55, body.colors[0]);
  g.addColorStop(1, body.colors[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface shading: a soft terminator on the far side.
  const shade = ctx.createRadialGradient(x + r * 0.5, y + r * 0.5, r * 0.2, x + r * 0.4, y + r * 0.4, r * 1.4);
  shade.addColorStop(0, 'rgba(0,0,10,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surveyed bodies get a gold marker; charted ones show their resource.
  if (body.surveyed) {
    ctx.strokeStyle = PALETTE.hudGold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = body.charted ? PALETTE.hudText : PALETTE.hudDim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(body.name, x, y - r - 10);
  if (body.charted) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudGold;
    const label = body.surveyed
      ? `✓ ${body.resourceLabel} — surveyed`
      : `${body.resourceLabel} · ${body.amount} ${body.resourceUnit} · ${body.credits} cr`;
    ctx.fillText(label, x, y + r + 18);
  }
}

function drawStar(ctx, system, cam, time) {
  const x = system.x - cam.x + VIEW.width / 2;
  const y = system.y - cam.y + VIEW.height / 2;
  const r = system.radius;
  const pulse = 1 + 0.03 * Math.sin(time * 1.4);
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.6);
  glow.addColorStop(0, system.starClass.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r * pulse);
  g.addColorStop(0, '#fff8e0');
  g.addColorStop(0.5, system.starClass.color);
  g.addColorStop(1, '#c96a2a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${system.name} — ${system.starClass.name} star`, x, y - r - 16);
}

function drawStation(ctx, station, cam, time) {
  const x = station.x - cam.x + VIEW.width / 2;
  const y = station.y - cam.y + VIEW.height / 2;
  const r = station.radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = PALETTE.stationRing;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${station.name} — dock to refuel`, x, y - r - 10);
}

function drawShip(ctx, ship, cam, particles, time) {
  const x = ship.x - cam.x + VIEW.width / 2;
  const y = ship.y - cam.y + VIEW.height / 2;
  for (const p of particles) {
    const px = p.x - cam.x + VIEW.width / 2;
    const py = p.y - cam.y + VIEW.height / 2;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flick + 14);
    flame.addColorStop(0, PALETTE.flameCore);
    flame.addColorStop(1, 'rgba(255, 122, 47, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Recognisable silhouette: swept dart hull, cockpit, twin wings.
  ctx.fillStyle = PALETTE.shipHull;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(6, 2);
  ctx.lineTo(16, 12);
  ctx.lineTo(7, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-7, 10);
  ctx.lineTo(-16, 12);
  ctx.lineTo(-6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(3, -2);
  ctx.lineTo(-3, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d3a5f';
  ctx.beginPath();
  ctx.arc(0, -6, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Target ring around the autopilot destination.
  if (ship.target) {
    const tx = ship.target.x - cam.x + VIEW.width / 2;
    const ty = ship.target.y - cam.y + VIEW.height / 2;
    ctx.strokeStyle = PALETTE.targetRing;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(tx, ty, 26 + Math.sin(time * 3) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawScanPulse(ctx, ship, pulse, cam) {
  if (pulse <= 0) return;
  const x = ship.x - cam.x + VIEW.width / 2;
  const y = ship.y - cam.y + VIEW.height / 2;
  const radius = (1 - pulse) * 950 * 0.9 + 30;
  ctx.strokeStyle = `rgba(110, 220, 255, ${0.85 * pulse})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawMinimap(ctx, sector, ship, station) {
  const w = 190;
  const h = 124;
  const x0 = VIEW.width - w - 14;
  const y0 = 14;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, h, 6);
  ctx.fill();
  ctx.stroke();
  const sx = (wx) => x0 + (wx / 6400) * w;
  const sy = (wy) => y0 + (wy / 4200) * h;
  for (const system of sector.systems) {
    ctx.fillStyle = system.starClass.color;
    ctx.beginPath();
    ctx.arc(sx(system.x), sy(system.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const body of sector.bodies) {
    if (!body.charted) continue;
    ctx.fillStyle = body.surveyed ? PALETTE.hudGold : PALETTE.hudText;
    ctx.beginPath();
    ctx.arc(sx(body.x), sy(body.y), body.surveyed ? 2.6 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.fillRect(sx(station.x) - 2, sy(station.y) - 2, 4, 4);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(ship.x), sy(ship.y), 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(sx(ship.x), sy(ship.y), 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x0 + 8, y0 + h - 6);
}

/** Draw one frame of the world. cam is the world point at screen centre. */
export function renderWorld(ctx, state, time) {
  const { sector, ship, station, stars, nebulae, particles, survey } = state;
  const cam = { x: ship.x, y: ship.y };
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#04060f');
  bg.addColorStop(1, '#0a1030');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawNebula(ctx, nebulae, cam);
  drawStarfield(ctx, stars, cam, time);
  for (const system of sector.systems) drawStar(ctx, system, cam, time);
  for (const body of sector.bodies) drawBody(ctx, body, cam, time);
  drawStation(ctx, station, cam, time);
  drawScanPulse(ctx, ship, survey.scanPulse, cam);
  drawShip(ctx, ship, cam, particles, time);
  drawMinimap(ctx, sector, ship, station);
}
