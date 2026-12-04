// Farlight Survey — the discovery log.
// One job: keep the mission log the player (and the judge) reads.
export function makeLog() {
  return { entries: [] };
}

export function logEntry(log, sol, text, kind) {
  const entry = { sol, text, kind: kind || 'info' };
  log.entries.push(entry);
  if (log.entries.length > 40) log.entries.shift();
  return entry;
}

export function logLines(log) {
  return log.entries.map((e) => `SOL ${e.sol} — ${e.text}`);
}
