// Duel log identity, JSON export and import. The short hash fingerprints
// the canonical JSON of the whole log, so a replay can prove it is the
// exact same duel: same seed + same bots => same log => same hash.
export function canonicalDuelJson(log) {
  return JSON.stringify(log);
}

export function hashDuelLog(log) {
  const text = canonicalDuelJson(log);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 16777619);
    h2 = Math.imul(h2 ^ (code + i % 251), 31);
  }
  const part = (value) => (value >>> 0).toString(16).padStart(8, '0');
  return part(h1) + part(h2);
}

export function shortHash(log) {
  return hashDuelLog(log).slice(0, 10);
}

export function exportDuelLogJson(log) {
  return JSON.stringify({ ...log, logHash: hashDuelLog(log) }, null, 2);
}

export function importDuelLogJson(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.format !== 'botarena-duel-log/v1') {
    throw new Error('Not a botarena-duel-log/v1 document.');
  }
  if (!Array.isArray(parsed.orders) || parsed.orders.length !== 30) {
    throw new Error('Duel log must contain exactly 30 orders.');
  }
  if (!Array.isArray(parsed.playings) || parsed.playings.length !== 2) {
    throw new Error('Duel log must contain two playings (seats swapped).');
  }
  for (const playing of parsed.playings) {
    if (!Array.isArray(playing.steps) || playing.steps.length !== 30) {
      throw new Error('Each playing must contain 30 steps.');
    }
  }
  const { logHash, ...log } = parsed;
  const recomputed = hashDuelLog(log);
  return { log, logHash: recomputed, hashMatches: !logHash || logHash === recomputed };
}
