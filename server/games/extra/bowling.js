// Bowling: one frame (up to two balls). The frame result is drawn from a weight table per lane risk;
// which pins fall is cosmetic detail drawn afterwards from the same fair rng.
import { instantBet, registerLabel, registerEdge } from '../../bank.js';
import { RTP, choice, assertExactRtp, withOdds, pick, pickPair, between, round } from './_sport.js';

const O = (key, label, m, w) => ({ key, label, m, w });
/** Integer weights out of 100,000. Every table returns exactly 99.00% (checked at startup). */
const RAW = {
  low: [
    O('strike', 'Strike', 3, 11000), O('spare', 'Spare', 1.6, 21750), O('o9', 'Nine', 1.1, 18000), O('o8', 'Eight', 0.6, 14000),
    O('o7', 'Seven', 0.3, 10000), O('o6', 'Six', 0, 9000), O('o5', 'Five', 0, 6000), O('o4', 'Four', 0, 4000), O('o3', 'Three', 0, 2500),
    O('o2', 'Two', 0, 1500), O('o1', 'One', 0, 1000), O('o0', 'Gutter', 0, 1250),
  ],
  medium: [
    O('strike', 'Strike', 8, 5700), O('spare', 'Spare', 2, 13000), O('o9', 'Nine', 1.2, 15000), O('o8', 'Eight', 0.5, 14000),
    O('o7', 'Seven', 0.2, 12000), O('o6', 'Six', 0, 11000), O('o5', 'Five', 0, 9000), O('o4', 'Four', 0, 7000), O('o3', 'Three', 0, 5000),
    O('o2', 'Two', 0, 3500), O('o1', 'One', 0, 2300), O('o0', 'Gutter', 0, 2500),
  ],
  high: [
    O('strike', 'Strike', 50, 1200), O('spare', 'Spare', 3, 6000), O('o9', 'Nine', 1.5, 12000), O('o8', 'Eight', 0.3, 10000),
    O('o7', 'Seven', 0, 16000), O('o6', 'Six', 0, 15000), O('o5', 'Five', 0, 12000), O('o4', 'Four', 0, 9000), O('o3', 'Three', 0, 7000),
    O('o2', 'Two', 0, 5000), O('o1', 'One', 0, 3300), O('o0', 'Gutter', 0, 3500),
  ],
};
export const BOWLING = Object.fromEntries(Object.entries(RAW).map(([k, rows]) => [k, assertExactRtp(`bowling/${k}`, rows)]));
const RISKS = Object.keys(BOWLING);

/** Pin deck in feet: pin 1 (head pin) at the origin, rows 0.866 ft apart, x to the bowler's right. Index i = pin i+1. */
export const PINS = [
  [0, 0], [-0.5, 0.866], [0.5, 0.866], [-1, 1.732], [0, 1.732], [1, 1.732], [-1.5, 2.598], [-0.5, 2.598], [0.5, 2.598], [1.5, 2.598],
];
const GUTTER_X = 2.1;

/** The k standing pins nearest the ball's line go down (front pins first, a little scatter). */
function knock(rng, standing, k, line) {
  if (k <= 0) return [];
  if (k >= standing.length) return [...standing];
  return standing
    .map((i) => {
      const [x, y] = PINS[i];
      return { i, d: Math.abs(x - (line.x + line.drift * y)) + 0.12 * y + rng.next() * 0.5 };
    })
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
    .map((s) => s.i);
}

/** Where the first ball meets the deck for a given count (the pocket for big counts, the edges for small ones). */
function firstLine(rng, k) {
  const sgn = rng.next() < 0.5 ? -1 : 1;
  if (k === 0) return { x: GUTTER_X * sgn, drift: 0, gutter: true };
  if (k >= 7) return rng.next() < 0.82 ? { x: between(rng, 0.12, 0.42), drift: -0.18 } : { x: -between(rng, 0.1, 0.4), drift: 0.12 };
  if (k >= 4) return { x: sgn * between(rng, 0.5, 0.95), drift: -0.08 * sgn };
  return { x: sgn * between(rng, 0.95, 1.55), drift: 0 };
}

/** Second ball: through the middle of what's left (spare / partial), through a gap or into the gutter (miss). */
function secondLine(rng, left, k2) {
  const xs = left.map((i) => PINS[i][0]);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  if (k2 === 0) {
    const side = rng.next() < 0.5 ? -1 : 1;
    // a ball (r .36 ft) clears a pin (r .2 ft) only 0.6 ft off its centre and must stay on the lane (|x| ≤ 1.35)
    const gaps = [];
    for (let x = -1.35; x <= 1.351; x += 0.05) if (xs.every((px) => Math.abs(px - x) >= 0.62)) gaps.push(x);
    if (!gaps.length || rng.next() < 0.35) return { x: GUTTER_X * side, drift: 0, gutter: true };
    return { x: gaps[rng.int(gaps.length)], drift: 0 };
  }
  const target = k2 >= left.length ? (lo + hi) / 2 : rng.next() < 0.5 ? lo : hi;
  return { x: Math.max(-1.6, Math.min(1.6, target + between(rng, -0.12, 0.12))), drift: 0 };
}

const spread = (pins) => {
  if (pins.length < 2) return 0;
  const xs = pins.map((i) => PINS[i][0]);
  return Math.max(...xs) - Math.min(...xs);
};

/** Builds the frame for a drawn result: which pins each ball takes out (pin numbers 1-10). */
export function frameFor(rng, key) {
  const all = PINS.map((_, i) => i);
  if (key === 'strike') {
    const line1 = firstLine(rng, 10);
    return { result: 'strike', pins: 10, first: all.map((i) => i + 1), second: null, line1, line2: null };
  }
  const total = key === 'spare' ? 10 : Number(key.slice(1));
  const k1 =
    key === 'spare'
      ? pickPair(rng, [[9, 45], [8, 30], [7, 15], [6, 6], [5, 4]])
      : total === 0
        ? 0
        : pickPair(rng, [[total, 50], [total - 1, 30], [total - 2, 15], [total - 3, 5]].filter(([k]) => k >= 0));
  let line1 = firstLine(rng, k1);
  let first = knock(rng, all, k1, line1);
  // a spare should look makeable: re-draw wide splits a few times
  for (let t = 0; key === 'spare' && t < 4 && spread(all.filter((i) => !first.includes(i))) > 1.6; t++) {
    line1 = firstLine(rng, k1);
    first = knock(rng, all, k1, line1);
  }
  const left = all.filter((i) => !first.includes(i));
  const k2 = total - k1;
  const line2 = secondLine(rng, left, k2);
  const second = knock(rng, left, k2, line2);
  return {
    result: key === 'spare' ? 'spare' : 'open',
    pins: total,
    first: first.map((i) => i + 1).sort((a, b) => a - b),
    second: second.map((i) => i + 1).sort((a, b) => a - b),
    line1: { ...line1, x: round(line1.x, 3), drift: round(line1.drift, 3) },
    line2: { ...line2, x: round(line2.x, 3), drift: round(line2.drift, 3) },
  };
}

export function resolveFrame(rng, risk) {
  const row = pick(rng, BOWLING[risk]);
  const frame = frameFor(rng, row.key);
  return { risk, key: row.key, label: row.label, ...frame, seed: round(rng.next(), 4), multiplier: row.m };
}

export default function register(router) {
  registerLabel('bowling', 'Bowling');
  registerEdge('bowling', 1 - RTP);

  router.get('/bowling/table', (_req, res) =>
    res.json({ rtp: RTP, risks: Object.fromEntries(RISKS.map((r) => [r, withOdds(BOWLING[r])])), pins: PINS })
  );

  router.post('/bowling', (req, res) => {
    const risk = choice(req.body?.risk, RISKS, 'Pick a lane: low, medium or high');
    res.json(
      instantBet(req.user, 'bowling', req.body.amount, (rng) => {
        const r = resolveFrame(rng, risk);
        return { ...r, log: { risk, key: r.key, pins: r.pins } };
      })
    );
  });
}
