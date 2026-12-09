/**
 * Shared, side-effect-free math for the inst2 games (oracle, booster, glide, vault).
 * Nothing here touches the database, so the RTP scripts can import it directly.
 * All randomness comes from the provably-fair rng passed in (server/fair.js createRng).
 */

export const RTP = 0.99;

/** Floor to 2 decimals (epsilon guards float noise such as 4.35 * 100 = 434.999…). */
export const floor2 = (x) => Math.floor(x * 100 + 1e-9) / 100;
/** Floor to 4 decimals — ladder multipliers keep their precision instead of losing up to 0.6% RTP on low steps. */
export const floor4 = (x) => Math.floor(x * 1e4 + 1e-7) / 1e4;
/** Nearest 2 decimals — for parsing user-entered targets. */
export const round2 = (x) => Math.round(x * 100) / 100;
/** Products of 2-decimal numbers have at most 6 decimals; this only strips float noise. */
export const round6 = (x) => Math.round(x * 1e6) / 1e6;

export const own = (obj, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);

/**
 * Keep every advertised multiplier and every hand-picked weight except the cheapest entry's,
 * which is solved so the expected multiplier of one draw is exactly `target`.
 */
export function balanceWeights(items, target) {
  const lowest = items.reduce((a, b) => (b.m < a.m ? b : a));
  let sw = 0;
  let smw = 0;
  for (const it of items) {
    if (it === lowest) continue;
    sw += it.w;
    smw += it.m * it.w;
  }
  const x = (smw - target * sw) / (target - lowest.m);
  if (!(x > 0)) throw new Error('balanceWeights: table cannot reach the target');
  return items.map((it) => (it === lowest ? { ...it, w: x } : { ...it }));
}

export function withChances(items) {
  const tw = items.reduce((s, i) => s + i.w, 0);
  return items.map((i) => ({ ...i, p: i.w / tw }));
}

export const expectation = (items) => {
  const tw = items.reduce((s, i) => s + i.w, 0);
  return items.reduce((s, i) => s + (i.m * i.w) / tw, 0);
};

/* ================================================================ ORACLE
 * Three cards drawn independently (with replacement) from a weighted 12-card deck.
 * Payout = product of the three multipliers, so E[card] = 0.99^(1/3) gives exactly 99%.
 * The same twelve omens appear in both decks; the wild deck prints harsher and richer numbers.
 */
export const OMENS = [
  { id: 'storm', name: 'The Storm' },
  { id: 'crow', name: 'The Crow' },
  { id: 'moth', name: 'The Moth' },
  { id: 'hourglass', name: 'The Hourglass' },
  { id: 'anchor', name: 'The Anchor' },
  { id: 'mirror', name: 'The Mirror' },
  { id: 'key', name: 'The Key' },
  { id: 'lantern', name: 'The Lantern' },
  { id: 'tide', name: 'The Tide' },
  { id: 'comet', name: 'The Comet' },
  { id: 'eye', name: 'The Eye' },
  { id: 'sun', name: 'The Sun' },
];
const ORACLE_RAW = {
  //        storm crow  moth  hour  anch  mirr  key   lant  tide  comet eye   sun
  calm: { m: [0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2, 2.5, 3], w: [0, 10, 11, 12, 12, 11, 10, 9, 7, 4.5, 2.6, 1.6] },
  wild: { m: [0.1, 0.25, 0.5, 0.7, 0.9, 1, 1.2, 1.5, 2, 3, 5, 10], w: [0, 15, 13, 11, 10, 9, 8, 7, 5.5, 3.8, 2.2, 1] },
};
export const ORACLE_CARD_EV = Math.cbrt(RTP);
export const ORACLE = Object.fromEntries(
  Object.entries(ORACLE_RAW).map(([mode, { m, w }]) => [
    mode,
    withChances(balanceWeights(OMENS.map((o, i) => ({ ...o, rank: i + 1, m: m[i], w: w[i] })), ORACLE_CARD_EV)),
  ])
);
export const ORACLE_MODES = Object.keys(ORACLE);
export const oracleMax = (mode) => round6(Math.max(...ORACLE[mode].map((c) => c.m)) ** 3);

export function oracleResolve(rng, mode) {
  const deck = ORACLE[mode];
  const cards = [];
  const steps = [];
  let product = 1;
  for (let k = 0; k < 3; k++) {
    const c = rng.pickWeighted(deck);
    cards.push(deck.indexOf(c));
    product = round6(product * c.m);
    steps.push(product);
  }
  return { cards, steps, multiplier: product };
}

/* ================================================================ BOOSTER
 * A pack of five independent cards; payout = sum of their multipliers, so every card is worth
 * 0.99 / 5 = 0.198 on average. Tiers trade a cheaper floor for a richer top end.
 */
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
export const PACK_SIZE = 5;
export const BOOSTER_CARD_EV = RTP / PACK_SIZE;
const BOOSTER_RAW = {
  //                 common     uncommon    rare        epic       legendary  mythic
  starter: { label: 'Starter', items: [[0.05, 0], [0.12, 28], [0.3, 14], [0.8, 5], [2, 1.5], [5, 0.3]] },
  premium: { label: 'Premium', items: [[0.03, 0], [0.1, 25], [0.3, 12], [1, 4.2], [4, 1], [20, 0.12]] },
  collector: { label: 'Collector', items: [[0.02, 0], [0.08, 22], [0.25, 10], [1, 3.5], [8, 0.6], [100, 0.02]] },
};
export const BOOSTER = Object.fromEntries(
  Object.entries(BOOSTER_RAW).map(([tier, { label, items }]) => {
    const table = withChances(balanceWeights(items.map(([m, w], i) => ({ rarity: RARITIES[i], rank: i, m, w })), BOOSTER_CARD_EV));
    return [tier, { label, cards: PACK_SIZE, max: round6(PACK_SIZE * table[table.length - 1].m), items: table }];
  })
);
export const BOOSTER_TIERS = Object.keys(BOOSTER);

export function boosterResolve(rng, tier) {
  const items = BOOSTER[tier].items;
  const cards = [];
  let sum = 0;
  for (let k = 0; k < PACK_SIZE; k++) {
    const it = rng.pickWeighted(items);
    cards.push(items.indexOf(it));
    sum += it.m;
  }
  return { cards, multiplier: round2(sum) };
}

/* ================================================================ GLIDE
 * P(result >= x) = 0.99 / x for every x on the 0.01 grid up to the 1000× cap; win pays the target.
 */
export const GLIDE = { min: 1.01, max: 1000, cap: 1000 };
export function glideResult(rng) {
  const f = rng.next();
  return Math.min(GLIDE.cap, Math.max(1, floor2(RTP / (1 - f))));
}

/* ================================================================ VAULT
 * Six dials of ten digits; `alarms` digits per dial trip the alarm. Each safe pick multiplies by
 * 10 / (10 - alarms), with the 1% edge applied once: 0.99 · (10 / (10 - a))^k after k dials.
 */
export const VAULT_DIALS = 6;
export const VAULT = { easy: { alarms: 1 }, medium: { alarms: 3 }, hard: { alarms: 5 }, expert: { alarms: 7 }, insane: { alarms: 8 } };
export const VAULT_LEVELS = Object.keys(VAULT);
export const vaultMult = (d, k) => (k ? floor4(RTP * Math.pow(10 / (10 - VAULT[d].alarms), k)) : 1);
export const vaultTable = () =>
  Object.fromEntries(
    VAULT_LEVELS.map((d) => [
      d,
      { alarms: VAULT[d].alarms, dials: VAULT_DIALS, safe: (10 - VAULT[d].alarms) / 10, multipliers: Array.from({ length: VAULT_DIALS }, (_, i) => vaultMult(d, i + 1)) },
    ])
  );

export function vaultStart(rng, difficulty) {
  const a = VAULT[difficulty].alarms;
  const alarms = Array.from({ length: VAULT_DIALS }, () => rng.shuffle(10).slice(0, a).sort((x, y) => x - y));
  return { difficulty, alarms, level: 0, picks: [], sealed: false };
}

/** Applies a validated digit. Returns {done, multiplier} when the round ends, otherwise undefined. */
export function vaultPick(s, digit) {
  s.picks.push(digit);
  if (s.alarms[s.level].includes(digit)) {
    s.sealed = true;
    return { done: true, multiplier: 0 };
  }
  s.level++;
  if (s.level >= VAULT_DIALS) return { done: true, multiplier: vaultMult(s.difficulty, s.level) };
  return undefined;
}
