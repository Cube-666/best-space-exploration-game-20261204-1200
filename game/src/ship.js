// Farlight Survey — the survey ship: thrust, drift, fuel, autopilot.
// One job: move the ship and keep its state honest.
import { MISSION, SHIP_TUNING } from './config.js';
import { clampToWorld } from './world.js';

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: MISSION.startFuel,
    hull: MISSION.startHull,
    thrusting: false,
    target: null,
    docked: false,
  };
}

/**
 * Steer toward a point with a velocity controller: aim for a speed that
 * shrinks with distance, so the ship brakes as it closes in and settles
 * beside its target instead of overshooting it.
 */
export function autopilotSteering(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const wantSpeed = Math.min(300, dist * 0.6);
  const wantVx = dist > 0.01 ? (dx / dist) * wantSpeed : 0;
  const wantVy = dist > 0.01 ? (dy / dist) * wantSpeed : 0;
  const steerX = wantVx - ship.vx;
  const steerY = wantVy - ship.vy;
  const steerMag = Math.hypot(steerX, steerY);
  if (steerMag < 8) return { turn: 0, thrust: 0, dist, arrive: dist < 70 && Math.hypot(ship.vx, ship.vy) < 30 };
  const wantAngle = Math.atan2(steerY, steerX);
  let diff = wantAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-1, Math.min(1, diff * 2.2));
  // Thrust only once roughly facing the steering direction.
  const thrust = Math.abs(diff) < 0.9 ? Math.min(1, steerMag / 120) : 0;
  const arrive = dist < 70 && Math.hypot(ship.vx, ship.vy) < 30;
  return { turn, thrust, dist, arrive };
}

export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  let turn = 0;
  let thrust = 0;
  if (ship.target) {
    const steer = autopilotSteering(ship, ship.target.x, ship.target.y);
    turn = steer.turn;
    thrust = steer.thrust;
    if (steer.arrive) {
      ship.target = null;
      ship.vx *= 0.5;
      ship.vy *= 0.5;
    }
  } else {
    turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    thrust = input.up ? 1 : 0;
    if (input.down) thrust = -0.55;
  }
  ship.angle += turn * SHIP_TUNING.turnRate * dt;
  if (thrust !== 0 && ship.fuel > 0) {
    const burn = Math.abs(thrust) * SHIP_TUNING.burnPerSecond * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.vx += Math.cos(ship.angle) * SHIP_TUNING.thrust * thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_TUNING.thrust * thrust * dt;
    ship.thrusting = thrust > 0;
  }
  // Gentle drag so the ship settles; drift stays visible while coasting.
  const drag = Math.exp(-SHIP_TUNING.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_TUNING.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP_TUNING.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP_TUNING.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const clamped = clampToWorld(ship.x, ship.y);
  if (clamped.x !== ship.x) { ship.x = clamped.x; ship.vx *= -0.4; }
  if (clamped.y !== ship.y) { ship.y = clamped.y; ship.vy *= -0.4; }
  return ship;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function distanceTo(ship, point) {
  return Math.hypot(point.x - ship.x, point.y - ship.y);
}
