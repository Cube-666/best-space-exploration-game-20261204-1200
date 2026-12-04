// Farlight Survey — scan and survey: charting bodies and collecting finds.
// One job: turn a scan ping or a survey channel into resources and log lines.
import { MISSION } from './config.js';

export function makeSurvey() {
  return {
    scanCooldown: 0,
    scanPulse: 0,
    surveying: null,
    surveyProgress: 0,
  };
}

/** A scan charts every uncharted body inside range and returns what it found. */
export function doScan(survey, sector, ship) {
  if (survey.scanCooldown > 0) return [];
  survey.scanCooldown = MISSION.scanCooldownSeconds;
  survey.scanPulse = 1;
  const found = [];
  for (const body of sector.bodies) {
    if (body.charted) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (d <= MISSION.scanRange) {
      body.charted = true;
      found.push(body);
    }
  }
  return found;
}

/** Begin a survey channel when the ship is close enough to an un-surveyed body. */
export function tryStartSurvey(survey, sector, ship) {
  if (survey.surveying) return null;
  let best = null;
  let bestD = MISSION.surveyRange;
  for (const body of sector.bodies) {
    if (body.surveyed) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
    if (d < bestD) { best = body; bestD = d; }
  }
  if (!best) return null;
  survey.surveying = best;
  survey.surveyProgress = 0;
  return best;
}

/** Advance the survey channel; returns the body when it completes, else null. */
export function stepSurvey(survey, ship, dt) {
  survey.scanCooldown = Math.max(0, survey.scanCooldown - dt);
  survey.scanPulse = Math.max(0, survey.scanPulse - dt * 0.9);
  if (!survey.surveying) return null;
  const body = survey.surveying;
  const d = Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
  if (d > MISSION.surveyRange + 40) {
    survey.surveying = null;
    survey.surveyProgress = 0;
    return 'aborted';
  }
  survey.surveyProgress += dt / MISSION.surveySeconds;
  if (survey.surveyProgress >= 1) {
    survey.surveying = null;
    survey.surveyProgress = 0;
    body.surveyed = true;
    body.charted = true;
    return body;
  }
  return null;
}

/** The nearest body the ship could survey right now, for the prompt. */
export function nearestSurveyable(sector, ship) {
  let best = null;
  let bestD = MISSION.surveyRange;
  for (const body of sector.bodies) {
    if (body.surveyed) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
    if (d < bestD) { best = body; bestD = d; }
  }
  return best;
}
