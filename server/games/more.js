import { HttpError } from '../auth.js';
import { instantBet, multiBet } from '../bank.js';
import { stateful, floor2 } from './framework.js';

const pick = (rng, items) => rng.pickWeighted(items, 'w');

/** Scale a list of {m, w} so the expected multiplier equals `rtp`, flooring to 2 decimals. */
function normalize(items, rtp = 0.99) {
  const tw = items.reduce((s, i) => s + i.w, 0);
  const ev = items.reduce((s, i) => s + (i.m * i.w) / tw, 0);
  const k = rtp / ev;
  return items.map((i) => ({ ...i, m: floor2(i.m * k) }));
}
/** Keep the advertised multipliers and rebalance the weight of the cheapest outcome so EV == rtp. */
function balance(items, rtp = 0.99) {
  const lowest = items.reduce((a, b) => (b.m < a.m ? b : a));
  const sw = items.reduce((s, i) => s + i.w, 0);
  const smw = items.reduce((s, i) => s + i.m * i.w, 0);
  const x = (smw - rtp * sw) / (rtp - lowest.m);
  return items.map((i) => (i === lowest ? { ...i, w: Math.max(0.0001, i.w + x) } : { ...i }));
}
const evOf = (items) => {
  const tw = items.reduce((s, i) => s + i.w, 0);
  return items.reduce((s, i) => s + (i.m * i.w) / tw, 0);
};

/* ================================================================ ROULETTE (European) */
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const rouletteKey = (k) =>
  /^n([0-9]|[12][0-9]|3[0-6])$/.test(k) || ['red', 'black', 'odd', 'even', 'low', 'high', 'd1', 'd2', 'd3', 'c1', 'c2', 'c3'].includes(k);
export function roulettePays(n) {
  const pays = { [`n${n}`]: 36 };
  if (n === 0) return pays;
  pays[RED.has(n) ? 'red' : 'black'] = 2;
  pays[n % 2 ? 'odd' : 'even'] = 2;
  pays[n <= 18 ? 'low' : 'high'] = 2;
  pays[`d${Math.ceil(n / 12)}`] = 3;
  pays[`c${((n - 1) % 3) + 1}`] = 3;
  return pays;
}

/* ================================================================ SIC BO */
const SB_TOTAL = { 4: 61, 5: 31, 6: 18, 7: 13, 8: 9, 9: 7, 10: 7, 11: 7, 12: 7, 13: 9, 14: 13, 15: 18, 16: 31, 17: 61 };
const sicboKey = (k) =>
  ['small', 'big', 'odd', 'even', 'anytriple'].includes(k) || /^t(4|5|6|7|8|9|1[0-7])$/.test(k) || /^(double|triple|one)[1-6]$/.test(k);
export function sicboPays(d) {
  const sum = d[0] + d[1] + d[2];
  const triple = d[0] === d[1] && d[1] === d[2];
  const pays = {};
  if (!triple) {
    pays[sum <= 10 ? 'small' : 'big'] = 2;
    pays[sum % 2 ? 'odd' : 'even'] = 2;
  } else {
    pays.anytriple = 31;
    pays[`triple${d[0]}`] = 181;
  }
  if (SB_TOTAL[sum]) pays[`t${sum}`] = SB_TOTAL[sum];
  for (let f = 1; f <= 6; f++) {
    const n = d.filter((x) => x === f).length;
    if (n >= 2) pays[`double${f}`] = 11;
    if (n >= 1) pays[`one${f}`] = n + 1;
  }
  return pays;
}

/* ================================================================ KENO */
const binom = (n, k) => {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};
const KENO_RISK = { low: { start: 0.3, g: 2.1 }, medium: { start: 0.45, g: 3.4 }, high: { start: 0.6, g: 6 } };
function kenoTable() {
  const out = {};
  for (const [risk, { start, g }] of Object.entries(KENO_RISK)) {
    out[risk] = {};
    for (let k = 1; k <= 10; k++) {
      const P = Array.from({ length: k + 1 }, (_, h) => (binom(k, h) * binom(40 - k, 10 - h)) / binom(40, 10));
      const min = Math.max(1, Math.ceil(k * start));
      const raw = P.map((_, h) => (h >= min ? Math.pow(g, h - min + 1) : 0));
      const cap = 10000;
      const ev = (sc) => P.reduce((s, p, h) => s + p * Math.min(cap, floor2(raw[h] * sc)), 0);
      let lo = 0, hi = 1e7;
      for (let i = 0; i < 90; i++) {
        const mid = (lo + hi) / 2;
        if (ev(mid) > 0.99) hi = mid; else lo = mid;
      }
      out[risk][k] = raw.map((r) => Math.min(cap, floor2(r * lo)));
    }
  }
  return out;
}
export const KENO = kenoTable();

/* ================================================================ DARTS */
const DART_RAW = {
  low: [{ z: 'bull', m: 5, w: 4 }, { z: 'inner', m: 1.8, w: 20 }, { z: 'ring', m: 1.2, w: 30 }, { z: 'outer', m: 0.6, w: 30 }, { z: 'miss', m: 0, w: 16 }],
  medium: [{ z: 'bull', m: 15, w: 3 }, { z: 'inner', m: 3, w: 12 }, { z: 'ring', m: 1.2, w: 25 }, { z: 'outer', m: 0.4, w: 30 }, { z: 'miss', m: 0, w: 30 }],
  high: [{ z: 'bull', m: 80, w: 1 }, { z: 'inner', m: 5, w: 6 }, { z: 'ring', m: 1.5, w: 15 }, { z: 'outer', m: 0.2, w: 28 }, { z: 'miss', m: 0, w: 50 }],
};
export const DARTS = Object.fromEntries(Object.entries(DART_RAW).map(([k, v]) => [k, balance(v)]));
const ZONE_R = { bull: [0, 0.09], inner: [0.09, 0.36], ring: [0.36, 0.62], outer: [0.62, 0.97], miss: [1.04, 1.25] };

/* ================================================================ DERBY */
export const DERBY = [0.3, 0.24, 0.18, 0.13, 0.09, 0.06].map((p, i) => ({ i, p, m: floor2(0.99 / p) }));

/* ================================================================ CASES */
const CASE_RAW = {
  bronze: [[0.2, 20], [0.5, 30], [0.8, 20], [1.2, 15], [1.5, 8], [2, 5], [5, 1.6], [10, 0.4]],
  silver: [[0.1, 30], [0.3, 25], [0.6, 15], [1, 12], [2, 9], [4, 5], [10, 3], [25, 0.8], [50, 0.2]],
  gold: [[0.1, 35], [0.3, 20], [0.7, 15], [1.5, 12], [3, 9], [8, 3], [25, 1], [100, 0.25], [250, 0.05]],
  diamond: [[0, 30], [0.2, 25], [1, 15], [3, 10], [10, 5], [50, 1], [250, 0.15], [1000, 0.03]],
};
const RARITY = ['Scrap', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Relic', 'Ancient'];
export const CASES = Object.fromEntries(
  Object.entries(CASE_RAW).map(([k, v]) => [k, balance(v.map(([m, w], i) => ({ m, w, rarity: RARITY[i] })))])
);

/* ================================================================ SCRATCH */
export const SCRATCH = balance([
  { m: 0, w: 55, sym: null }, { m: 1, w: 22, sym: 'A' }, { m: 2, w: 10, sym: 'B' }, { m: 5, w: 5, sym: 'C' },
  { m: 10, w: 2.5, sym: 'D' }, { m: 25, w: 0.8, sym: 'E' }, { m: 100, w: 0.15, sym: 'F' }, { m: 500, w: 0.02, sym: 'G' },
]);
const SCRATCH_SYMS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
function scratchGrid(rng, win) {
  const cells = Array(9).fill(null);
  const slots = rng.shuffle(9);
  let k = 0;
  if (win) for (let i = 0; i < 3; i++) cells[slots[k++]] = win;
  const counts = {};
  if (win) counts[win] = 3;
  while (k < 9) {
    const s = SCRATCH_SYMS[rng.int(SCRATCH_SYMS.length)];
    if (s === win || (counts[s] ?? 0) >= 2) continue;
    counts[s] = (counts[s] ?? 0) + 1;
    cells[slots[k++]] = s;
  }
  return cells;
}

/* ================================================================ TOWER / PUMP / PENALTY / RPS tables */
export const TOWER = {
  easy: { cols: 4, bombs: 1 }, medium: { cols: 3, bombs: 1 }, hard: { cols: 2, bombs: 1 }, expert: { cols: 3, bombs: 2 }, master: { cols: 4, bombs: 3 },
};
const TOWER_LEVELS = 9;
export const towerMult = (d, k) => (k ? floor2(0.99 * Math.pow(TOWER[d].cols / (TOWER[d].cols - TOWER[d].bombs), k)) : 1);

export const PUMP = { easy: { s: 0.95, max: 30 }, medium: { s: 0.88, max: 25 }, hard: { s: 0.75, max: 20 }, expert: { s: 0.6, max: 15 } };
export const pumpMult = (d, k) => (k ? floor2(0.99 / Math.pow(PUMP[d].s, k)) : 1);

export const PENALTY = { classic: { keeper: 1 }, hard: { keeper: 2 } }; // zones covered of 3
const PENALTY_KICKS = 5;
export const penaltyMult = (m, goals) => (goals ? floor2(0.99 * Math.pow(3 / (3 - PENALTY[m].keeper), goals)) : 1);

/* ================================================================ CRASH */
const CRASH_K = 0.00006; // multiplier = e^(K·ms)
const crashAt = (ms) => Math.floor(Math.exp(CRASH_K * Math.max(0, ms)) * 100) / 100;

/* ================================================================ registration */
export function registerMore(router) {
  // ---- roulette
  router.post('/roulette', (req, res) => {
    res.json(multiBet(req.user, 'roulette', req.body.bets, rouletteKey, (rng) => {
      const n = rng.int(37);
      return { number: n, color: n === 0 ? 'green' : RED.has(n) ? 'red' : 'black', pays: roulettePays(n) };
    }));
  });

  // ---- sic bo
  router.post('/sicbo', (req, res) => {
    res.json(multiBet(req.user, 'sicbo', req.body.bets, sicboKey, (rng) => {
      const dice = [rng.int(6) + 1, rng.int(6) + 1, rng.int(6) + 1];
      return { dice, sum: dice[0] + dice[1] + dice[2], pays: sicboPays(dice) };
    }));
  });

  // ---- keno
  router.get('/keno/table', (_req, res) => res.json(KENO));
  router.post('/keno', (req, res) => {
    const risk = req.body.risk in KENO ? req.body.risk : 'medium';
    const picks = [...new Set((req.body.picks ?? []).map(Number))].filter((n) => Number.isInteger(n) && n >= 1 && n <= 40);
    if (picks.length < 1 || picks.length > 10) throw new HttpError(400, 'Pick 1 to 10 numbers');
    res.json(instantBet(req.user, 'keno', req.body.amount, (rng) => {
      const drawn = rng.shuffle(40).slice(0, 10).map((x) => x + 1);
      const hits = picks.filter((p) => drawn.includes(p));
      return { drawn, picks, hits, risk, multiplier: KENO[risk][picks.length][hits.length], log: { risk, picks: picks.length, hits: hits.length } };
    }));
  });

  // ---- darts
  router.get('/darts/table', (_req, res) => res.json({ zones: DARTS, radii: ZONE_R }));
  router.post('/darts', (req, res) => {
    const risk = req.body.risk in DARTS ? req.body.risk : 'medium';
    res.json(instantBet(req.user, 'darts', req.body.amount, (rng) => {
      const z = pick(rng, DARTS[risk]);
      const [r0, r1] = ZONE_R[z.z];
      const radius = r0 + (r1 - r0) * (0.1 + 0.8 * rng.next());
      const angle = rng.next() * Math.PI * 2;
      return { zone: z.z, radius, angle, risk, multiplier: z.m, log: { risk, zone: z.z } };
    }));
  });

  // ---- cups (shell game)
  router.post('/cups', (req, res) => {
    const cups = Math.min(5, Math.max(2, Math.floor(Number(req.body.cups) || 3)));
    const choice = Math.floor(Number(req.body.pick));
    if (!(choice >= 0 && choice < cups)) throw new HttpError(400, 'Pick a cup');
    res.json(instantBet(req.user, 'cups', req.body.amount, (rng) => {
      const ball = rng.int(cups);
      const win = ball === choice;
      return { ball, pick: choice, cups, win, multiplier: win ? floor2(0.99 * cups) : 0, log: { cups, ball, pick: choice } };
    }));
  });

  // ---- drone derby
  router.get('/derby/table', (_req, res) => res.json(DERBY));
  router.post('/derby', (req, res) => {
    const runner = Math.floor(Number(req.body.runner));
    if (!(runner >= 0 && runner < DERBY.length)) throw new HttpError(400, 'Pick a drone');
    res.json(instantBet(req.user, 'derby', req.body.amount, (rng) => {
      const winner = rng.pickWeighted(DERBY.map((d) => ({ ...d, w: d.p }))).i;
      const rest = rng.shuffle(DERBY.length).filter((i) => i !== winner);
      const order = [winner, ...rest];
      const seeds = DERBY.map(() => rng.next());
      return { winner, order, seeds, runner, multiplier: winner === runner ? DERBY[runner].m : 0, log: { runner, winner } };
    }));
  });

  // ---- cases
  router.get('/cases/table', (_req, res) => res.json(CASES));
  router.post('/cases', (req, res) => {
    const tier = req.body.tier in CASES ? req.body.tier : 'bronze';
    res.json(instantBet(req.user, 'cases', req.body.amount, (rng) => {
      const items = CASES[tier];
      const idx = items.indexOf(pick(rng, items));
      return { tier, index: idx, item: items[idx], multiplier: items[idx].m, log: { tier, index: idx } };
    }));
  });

  // ---- scratch cards
  router.get('/scratch/table', (_req, res) => res.json(SCRATCH));
  router.post('/scratch', (req, res) => {
    res.json(instantBet(req.user, 'scratch', req.body.amount, (rng) => {
      const prize = pick(rng, SCRATCH);
      const grid = scratchGrid(rng, prize.sym);
      return { grid, symbol: prize.sym, multiplier: prize.m, log: { prize: prize.m } };
    }));
  });

  // ---- tower
  router.get('/tower/table', (_req, res) =>
    res.json(Object.fromEntries(Object.keys(TOWER).map((d) => [d, { ...TOWER[d], levels: TOWER_LEVELS, multipliers: Array.from({ length: TOWER_LEVELS }, (_, i) => towerMult(d, i + 1)) }])))
  );
  stateful(router, 'tower', {
    validate: (b) => {
      if (b.difficulty && !(b.difficulty in TOWER)) throw new HttpError(400, 'Unknown difficulty');
    },
    start: (b, rng) => {
      const d = b.difficulty in TOWER ? b.difficulty : 'easy';
      const { cols, bombs } = TOWER[d];
      const rows = Array.from({ length: TOWER_LEVELS }, () => rng.shuffle(cols).slice(0, bombs));
      return { difficulty: d, rows, level: 0, picks: [] };
    },
    view: (s, reveal) => ({
      difficulty: s.difficulty,
      level: s.level,
      picks: s.picks,
      cols: TOWER[s.difficulty].cols,
      levels: TOWER_LEVELS,
      multiplier: towerMult(s.difficulty, s.level),
      next: s.level < TOWER_LEVELS ? towerMult(s.difficulty, s.level + 1) : null,
      bombs: reveal ? s.rows : s.rows.slice(0, s.level),
      lost: reveal ? !!s.lost : false,
    }),
    log: (s) => ({ difficulty: s.difficulty, level: s.level }),
    actions: {
      pick: (s, b) => {
        const col = Math.floor(Number(b.col));
        if (!(col >= 0 && col < TOWER[s.difficulty].cols)) throw new HttpError(400, 'Invalid tile');
        s.picks.push(col);
        if (s.rows[s.level].includes(col)) return (s.lost = true), { done: true, multiplier: 0 };
        s.level++;
        if (s.level >= TOWER_LEVELS) return { done: true, multiplier: towerMult(s.difficulty, s.level) };
      },
      cashout: (s) => {
        if (!s.level) throw new HttpError(400, 'Climb at least one floor');
        return { done: true, multiplier: towerMult(s.difficulty, s.level) };
      },
    },
  });

  // ---- pump
  router.get('/pump/table', (_req, res) =>
    res.json(Object.fromEntries(Object.keys(PUMP).map((d) => [d, { ...PUMP[d], multipliers: Array.from({ length: PUMP[d].max }, (_, i) => pumpMult(d, i + 1)) }])))
  );
  stateful(router, 'pump', {
    start: (b, rng) => {
      const d = b.difficulty in PUMP ? b.difficulty : 'easy';
      let popAt = PUMP[d].max + 1;
      for (let i = 1; i <= PUMP[d].max; i++) if (rng.next() > PUMP[d].s) { popAt = i; break; }
      return { difficulty: d, popAt, pumps: 0 };
    },
    view: (s, reveal) => ({
      difficulty: s.difficulty,
      pumps: s.pumps,
      max: PUMP[s.difficulty].max,
      multiplier: pumpMult(s.difficulty, s.pumps),
      next: s.pumps < PUMP[s.difficulty].max ? pumpMult(s.difficulty, s.pumps + 1) : null,
      popped: reveal ? s.pumps === s.popAt : false,
      popAt: reveal ? s.popAt : undefined,
    }),
    log: (s) => ({ difficulty: s.difficulty, pumps: s.pumps }),
    actions: {
      pump: (s) => {
        s.pumps++;
        if (s.pumps === s.popAt) return { done: true, multiplier: 0 };
        if (s.pumps >= PUMP[s.difficulty].max) return { done: true, multiplier: pumpMult(s.difficulty, s.pumps) };
      },
      cashout: (s) => {
        if (!s.pumps) throw new HttpError(400, 'Pump at least once');
        return { done: true, multiplier: pumpMult(s.difficulty, s.pumps) };
      },
    },
  });

  // ---- penalty shoot-out
  stateful(router, 'penalty', {
    start: (b, rng) => {
      const mode = b.mode in PENALTY ? b.mode : 'classic';
      const keeper = Array.from({ length: PENALTY_KICKS }, () => rng.shuffle(3).slice(0, PENALTY[mode].keeper));
      return { mode, keeper, kicks: [], goals: 0 };
    },
    view: (s, reveal) => ({
      mode: s.mode,
      kicks: s.kicks,
      goals: s.goals,
      max: PENALTY_KICKS,
      multiplier: penaltyMult(s.mode, s.goals),
      next: s.goals < PENALTY_KICKS ? penaltyMult(s.mode, s.goals + 1) : null,
      saved: reveal ? !!s.saved : false,
    }),
    log: (s) => ({ mode: s.mode, goals: s.goals }),
    actions: {
      kick: (s, b) => {
        const zone = Math.floor(Number(b.zone));
        if (!(zone >= 0 && zone < 3)) throw new HttpError(400, 'Pick a corner');
        const dive = s.keeper[s.kicks.length];
        const goal = !dive.includes(zone);
        s.kicks.push({ zone, dive, goal });
        if (!goal) return (s.saved = true), { done: true, multiplier: 0 };
        s.goals++;
        if (s.goals >= PENALTY_KICKS) return { done: true, multiplier: penaltyMult(s.mode, s.goals) };
      },
      cashout: (s) => {
        if (!s.goals) throw new HttpError(400, 'Score at least once');
        return { done: true, multiplier: penaltyMult(s.mode, s.goals) };
      },
    },
  });

  // ---- rock paper scissors streak
  const beats = (a, b) => (a === 0 && b === 2) || (a === 1 && b === 0) || (a === 2 && b === 1); // 0 rock, 1 paper, 2 scissors
  const rpsMult = (w) => (w ? floor2(0.99 * Math.pow(2, w)) : 1);
  stateful(router, 'rps', {
    start: (_b, rng) => ({ house: Array.from({ length: 200 }, () => rng.int(3)), idx: 0, wins: 0, rounds: [] }),
    view: (s, reveal) => ({ wins: s.wins, rounds: s.rounds.slice(-12), multiplier: rpsMult(s.wins), next: rpsMult(s.wins + 1), lost: reveal ? !!s.lost : false }),
    log: (s) => ({ wins: s.wins }),
    actions: {
      play: (s, b) => {
        const you = Math.floor(Number(b.hand));
        if (!(you >= 0 && you < 3)) throw new HttpError(400, 'Pick rock, paper or scissors');
        if (s.idx >= s.house.length) return { done: true, multiplier: rpsMult(s.wins) };
        const house = s.house[s.idx++];
        const result = you === house ? 'tie' : beats(you, house) ? 'win' : 'lose';
        s.rounds.push({ you, house, result });
        if (result === 'lose') return (s.lost = true), { done: true, multiplier: 0 };
        if (result === 'win') s.wins++;
        if (s.wins >= 20) return { done: true, multiplier: rpsMult(s.wins) };
      },
      cashout: (s) => {
        if (!s.wins) throw new HttpError(400, 'Win at least one round');
        return { done: true, multiplier: rpsMult(s.wins) };
      },
    },
  });

  // ---- crash (real-time, single player)
  const crashSettle = (s, now) => {
    const ms = now - s.start;
    const m = crashAt(ms);
    if (s.auto && s.auto <= s.crash && m >= s.auto) return { done: true, multiplier: s.auto };
    if (m >= s.crash) return (s.crashed = true), { done: true, multiplier: 0 };
    return null;
  };
  stateful(router, 'crash', {
    validate: (b) => {
      if (b.auto !== undefined && b.auto !== null && b.auto !== '' && !(Number(b.auto) >= 1.01)) throw new HttpError(400, 'Auto cash-out must be ≥ 1.01');
    },
    start: (b, rng) => {
      const f = rng.next();
      const crash = Math.min(10000, Math.max(1, floor2(0.99 / (1 - f))));
      const auto = Number(b.auto) >= 1.01 ? floor2(Number(b.auto)) : null;
      return { crash, auto, start: Date.now() + 1200, crashed: false };
    },
    afterStart: (s) => (s.crash <= 1 ? ((s.crashed = true), { done: true, multiplier: 0 }) : undefined),
    onResume: (s) => crashSettle(s, Date.now()),
    view: (s, reveal) => ({ auto: s.auto, elapsed: Date.now() - s.start, k: CRASH_K, crash: reveal ? s.crash : undefined, crashed: reveal ? s.crashed : false }),
    log: (s) => ({ crash: s.crash, auto: s.auto }),
    actions: {
      tick: (s) => crashSettle(s, Date.now()) ?? undefined,
      cashout: (s) => {
        const now = Date.now();
        const r = crashSettle(s, now);
        if (r) return r;
        if (now < s.start) throw new HttpError(400, 'Not launched yet');
        return { done: true, multiplier: crashAt(now - s.start) };
      },
    },
  });
}

export const _internal = { evOf, normalize, balance, crashAt };
