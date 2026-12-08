// Shared game math. House edge: 1% on originals.
export const EDGE = 0.99;
export const round2 = (x) => Math.floor(x * 100) / 100;

// ---------- Diamonds ----------
export const DIAMOND_COLORS = ['green', 'purple', 'yellow', 'red', 'cyan', 'orange', 'blue'];
export const DIAMOND_PAYS = {
  five: 100,
  four: 6,
  fullHouse: 4,
  three: 2.6,
  twoPair: 2,
  pair: 0.15,
  none: 0,
};
export function diamondHand(gems) {
  const counts = {};
  for (const g of gems) counts[g] = (counts[g] || 0) + 1;
  const c = Object.values(counts).sort((a, b) => b - a);
  if (c[0] === 5) return 'five';
  if (c[0] === 4) return 'four';
  if (c[0] === 3 && c[1] === 2) return 'fullHouse';
  if (c[0] === 3) return 'three';
  if (c[0] === 2 && c[1] === 2) return 'twoPair';
  if (c[0] === 2) return 'pair';
  return 'none';
}

// ---------- Plinko ----------
const binom = (n, k) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};
const PLINKO_SPEC = {
  // rows: { risk: [edge multiplier, center multiplier] }
  8: { low: [5.6, 0.5], medium: [13, 0.4], high: [29, 0.2] },
  12: { low: [10, 0.5], medium: [33, 0.3], high: [170, 0.2] },
  16: { low: [16, 0.5], medium: [110, 0.3], high: [1000, 0.2] },
};
const niceRound = (x) => (x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.floor(x * 100) / 100);

function buildPlinko(n, edge, center) {
  const half = n / 2;
  const probs = Array.from({ length: n + 1 }, (_, k) => binom(n, k) / 2 ** n);
  const table = (p) =>
    probs.map((_, k) => {
      const d = Math.abs(k - half) / half;
      return center + (edge - center) * d ** p;
    });
  const ev = (t) => t.reduce((s, m, k) => s + m * probs[k], 0);
  let lo = 0.01, hi = 50;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (ev(table(mid)) > EDGE) lo = mid; else hi = mid;
  }
  const t = table((lo + hi) / 2).map(niceRound);
  t[0] = edge; t[n] = edge;
  return { multipliers: t, rtp: ev(t) };
}

export const PLINKO = {};
for (const [rows, risks] of Object.entries(PLINKO_SPEC)) {
  PLINKO[rows] = {};
  for (const [risk, [e, c]] of Object.entries(risks)) PLINKO[rows][risk] = buildPlinko(Number(rows), e, c);
}

// ---------- Wheel ----------
const WHEEL_BASE = {
  low: [1.2, 1.2, 1.5, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
  medium: [0, 1.5, 0, 1.9, 0, 1.5, 0, 2, 0, 3],
};
export function wheelSegments(risk, count) {
  if (risk === 'high') {
    const segs = Array(count).fill(0);
    segs[0] = round2(EDGE * count);
    return segs;
  }
  const base = WHEEL_BASE[risk];
  const out = [];
  for (let i = 0; i < count; i++) out.push(base[i % 10]);
  return out;
}
export const WHEEL_COUNTS = [10, 20, 30, 40, 50];

// ---------- Mines ----------
export function minesMultiplier(mines, revealed) {
  let m = EDGE;
  for (let i = 0; i < revealed; i++) m *= (25 - i) / (25 - mines - i);
  return round2(m);
}

// ---------- Crossing ----------
export const CROSSING = {
  easy: { death: 0.08, lanes: 25 },
  medium: { death: 0.15, lanes: 20 },
  hard: { death: 0.25, lanes: 15 },
  extreme: { death: 0.4, lanes: 10 },
};
export function crossingMultiplier(diff, step) {
  if (step === 0) return 1;
  return round2(EDGE / (1 - CROSSING[diff].death) ** step);
}
export function crossingTable(diff) {
  return Array.from({ length: CROSSING[diff].lanes }, (_, i) => crossingMultiplier(diff, i + 1));
}
