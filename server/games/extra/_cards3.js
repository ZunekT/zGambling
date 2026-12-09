// Shared helpers for the "card room II" games (war, reddog, andarbahar, dicepoker).
// Files starting with "_" are not auto-loaded as game modules.
import { HttpError } from '../../auth.js';
import { cardOf } from '../cards.js';

/** Card rank with aces high: 2..10, J=11, Q=12, K=13, A=14. */
export const hi = (c) => (c.r === 1 ? 14 : c.r);

/** A provably-fair shuffled shoe of `decks` standard 52-card decks, as {r, s} cards. */
export const shoe = (rng, decks = 1) => rng.shuffle(52 * decks).map((i) => cardOf(i % 52));

/** Exact binomial coefficient (small n). */
export function choose(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

export const round4 = (x) => Math.round(x * 1e4) / 1e4;

/** Strict boolean[5] parser for hold masks; throws 400 on malformed input. */
export function parseHold(raw, n = 5) {
  if (raw === undefined || raw === null) return Array(n).fill(false);
  if (!Array.isArray(raw) || raw.length !== n) throw new HttpError(400, `Hold must be a list of ${n} true/false values`);
  return raw.map((x) => {
    if (x === true || x === 1) return true;
    if (x === false || x === 0) return false;
    throw new HttpError(400, `Hold must be a list of ${n} true/false values`);
  });
}
