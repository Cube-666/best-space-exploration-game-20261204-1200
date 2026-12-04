// Farlight Survey — synthesized sounds, no audio files.
// One job: small WebAudio bleeps for scan, survey, discovery and thrust.
export function makeAudio() {
  return { ctx: null, enabled: true, thrustNode: null };
}

function ensureCtx(audio) {
  if (!audio.ctx) {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctor();
    } catch {
      audio.ctx = null;
    }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

function blip(audio, freq, dur, type, gain, slideTo) {
  if (!audio.enabled) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function unlockAudio(audio) {
  ensureCtx(audio);
}

export function playScan(audio) {
  blip(audio, 880, 0.5, 'sine', 0.07, 440);
}

export function playSurveyTick(audio) {
  blip(audio, 660, 0.08, 'square', 0.03);
}

export function playDiscovery(audio) {
  blip(audio, 523, 0.35, 'sine', 0.09);
  window.setTimeout(() => blip(audio, 784, 0.4, 'sine', 0.09), 120);
  window.setTimeout(() => blip(audio, 1046, 0.5, 'sine', 0.08), 260);
}

export function playDock(audio) {
  blip(audio, 392, 0.25, 'triangle', 0.08, 523);
}

export function playAlarm(audio) {
  blip(audio, 220, 0.3, 'sawtooth', 0.05, 180);
}
