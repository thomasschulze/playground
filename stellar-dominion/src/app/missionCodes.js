// Retro mission codes ("Passwörter"): a 6-character code per mission lets players
// continue the campaign when browser storage is unavailable.

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 to avoid confusion
const SALT = 0x5d3f1a7;

function hash(n) {
  let h = (n * 2654435761 + SALT) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

/** The code that unlocks mission `id`. */
export function codeForMission(id) {
  let h = hash(id * 7919 + 13);
  let out = '';
  for (let i = 0; i < 5; i++) { out += ALPHABET[h % 32]; h = Math.floor(h / 32); }
  out += ALPHABET[(id * 5 + 3) % 32];
  return out;
}

/** Mission id unlocked by `code`, or null when the code is invalid. */
export function missionForCode(code, missionIds) {
  const c = String(code || '').toUpperCase().trim();
  return missionIds.find((id) => codeForMission(id) === c) ?? null;
}

export const CODE_ALPHABET = ALPHABET;
