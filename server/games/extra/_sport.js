// Shared helpers for the sports & outdoors set (hoops, bowling, deepcast). Not auto-loaded (leading underscore).
import { HttpError } from '../../auth.js';

export const RTP = 0.99;

/** Validates a string choice against a fixed list (never trusts prototype keys). */
export function choice(value, allowed, message) {
  if (typeof value !== 'string' || !allowed.includes(value)) throw new HttpError(400, message);
  return value;
}

/**
 * Weight tables use integer weights and two-decimal multipliers, so the return is exact:
 * sum(round(m*100) * w) must equal round(rtp*100) * sum(w). Throws at startup if a table drifts.
 */
export function assertExactRtp(name, rows, rtp = RTP) {
  const W = rows.reduce((s, r) => s + r.w, 0);
  const num = rows.reduce((s, r) => s + Math.round(r.m * 100) * r.w, 0);
  if (!rows.every((r) => Number.isInteger(r.w) && r.w > 0)) throw new Error(`${name}: weights must be positive integers`);
  if (num !== Math.round(rtp * 100) * W) throw new Error(`${name}: RTP is ${(num / W).toFixed(4)}%, expected ${rtp * 100}%`);
  return rows;
}

/** Public view of a weight table: adds the exact probability of every row. */
export function withOdds(rows) {
  const W = rows.reduce((s, r) => s + r.w, 0);
  return rows.map((r) => ({ ...r, p: r.w / W }));
}

export const pick = (rng, rows) => rng.pickWeighted(rows, 'w');
export const between = (rng, a, b) => a + (b - a) * rng.next();
export const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

/** Weighted pick over [[value, weight], ...] pairs (cosmetic detail, still drawn from the fair rng). */
export function pickPair(rng, pairs) {
  return rng.pickWeighted(pairs.map(([v, w]) => ({ v, w })), 'w').v;
}
