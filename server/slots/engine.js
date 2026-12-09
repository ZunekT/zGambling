// Generic slot engine. All wins are expressed as multiples of the total bet.
//
// Modes
//   lines     fixed paylines, left to right (or both ways, see bothWays)
//   ways      243/1024 ways (adjacent reels from the left, any row)
//   cluster   pay-anywhere (8+ of a symbol anywhere) with tumbles and multiplier bombs
//   adjacent  connected clusters (4-neighbour, 5+) with tumbles and a cascade multiplier
// Modifiers (lines / ways)
//   expandWild    a wild that lands expands to cover its whole reel
//   wildMult      wilds carry a random multiplier (multiplies every win passing through them)
//   stickyWilds   during free spins every wild that lands stays for the rest of the feature
//   walkingWilds  during free spins every wild that lands stays and steps one reel to the left on each
//                 following free spin until it walks off the grid. step.walking = walking wilds on this
//                 spin's grid (the ones that stepped in from the right first, then the ones that just landed)
//   bothWays      (lines) every line also pays right to left. A combination that spans the whole line is the
//                 same from both sides, so it pays once
//   mystery       symbols flagged `mystery` land as boxes; once the grid is in, every box turns into the same
//                 regular symbol (drawn with equal odds) or, with probability cfg.mysteryWild, into a wild.
//                 Evaluation sees the revealed grid. step.pre = grid as it landed, step.mysteryAs = revealed id
//   fsMultiplier  free spins carry a multiplier that starts at ×1. The multiplier shown when a free spin starts
//                 applies to that spin's whole win; after every winning free spin it rises by +1 for the next
//                 one (cfg.fsMultMax caps it). spin.mult = multiplier applied, spin.multNext = next spin's
// Modifiers (cluster / adjacent)
//   cascadeMult   each consecutive tumble raises the win multiplier by one (free spins; always with cascadeBase)
// Bonus buy
//   spinSlot(cfg, rng, { buy: true }) plays a base spin whose grid holds exactly fs.trigger scatters at random
//   positions (one per reel on reel machines) and then the free spins. cfg.buyCost (× stake) is set by
//   simulation so the bought feature returns ~96.5% (node server/tools/rtp.js <spins> <id> --buy).

export const LINES_5x3 = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 2, 2, 2, 0],
];
export const LINES_3x3 = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];

const r4 = (x) => Math.round(x * 10000) / 10000;
const key = (r, c) => `${r}:${c}`;
const isTumble = (cfg) => cfg.mode === 'cluster' || cfg.mode === 'adjacent';

/** Symbols that can land on a reel. Cached per situation; same order as cfg.symbols, so draws are unchanged. */
function poolFor(cfg, reel, inFs, noScatter) {
  const k = reel * 4 + (inFs ? 2 : 0) + (noScatter ? 1 : 0);
  let pool = cfg.pools.get(k);
  if (!pool) {
    pool = cfg.symbols.filter((s) => {
      if (s.mult && !(inFs || cfg.multInBase)) return false;
      if (s.wild && cfg.wildReels && !cfg.wildReels.includes(reel)) return false;
      if (s.scatter && noScatter) return false;
      return true;
    });
    cfg.pools.set(k, pool);
  }
  return pool;
}

/** One symbol for `reel`. Reel machines hold at most one scatter per reel; `noScatter` keeps scatters out entirely. */
function pickSymbol(cfg, rng, reel, grid, inFs, noScatter = false) {
  const blocked = noScatter || (!isTumble(cfg) && !!grid?.[reel]?.some((id) => cfg.byId[id].scatter));
  return rng.pickWeighted(poolFor(cfg, reel, inFs, blocked)).id;
}

/** `fixed`: cells held by a wild (sticky / walking). `force`: bonus buy, exactly that many scatters. */
function makeGrid(cfg, rng, inFs, fixed, force = 0) {
  const grid = [];
  for (let r = 0; r < cfg.reels; r++) {
    grid.push([]);
    for (let c = 0; c < cfg.rows; c++) {
      if (fixed?.has(key(r, c))) grid[r].push(cfg.wildId);
      else grid[r].push(pickSymbol(cfg, rng, r, grid, inFs, force > 0));
    }
  }
  if (force > 0) placeScatters(cfg, rng, grid, force);
  return grid;
}

/** Bonus buy: `n` scatters at random positions — distinct reels on reel machines, distinct cells on tumble grids. */
function placeScatters(cfg, rng, grid, n) {
  if (isTumble(cfg)) {
    for (const i of rng.shuffle(cfg.reels * cfg.rows).slice(0, n)) grid[Math.floor(i / cfg.rows)][i % cfg.rows] = cfg.scatterId;
  } else {
    for (const r of rng.shuffle(cfg.reels).slice(0, n)) grid[r][rng.int(cfg.rows)] = cfg.scatterId;
  }
}

function countScatters(cfg, grid) {
  const pos = [];
  grid.forEach((col, r) => col.forEach((id, c) => cfg.byId[id].scatter && pos.push([r, c])));
  return pos;
}

/** weight of a cell for symbol `sym`: 0 no match, 1 match, n for a multiplier wild. */
const cellWeight = (cfg, id, symId, mults, r, c) => (id === symId ? 1 : cfg.byId[id].wild ? mults?.get(key(r, c)) ?? 1 : 0);

/** Best paying combination reading `ids` from index 0; `at(i)` is the reel of position i. */
function lineBest(cfg, ids, at, line, mults, lineBet) {
  const best = { win: 0, n: 0 };
  const first = ids.find((id) => !cfg.byId[id].wild);
  const candidates = new Set([first, ids[0]].filter(Boolean));
  for (const cand of candidates) {
    const sym = cfg.byId[cand];
    if (sym.scatter) continue;
    let n = 0;
    let m = 1;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (id === cand || cfg.byId[id].wild) {
        n++;
        if (cfg.byId[id].wild && mults) m *= mults.get(key(at(i), line[at(i)])) ?? 1;
      } else break;
    }
    const pay = (sym.pays?.[n] ?? 0) * lineBet * m;
    if (pay > best.win) Object.assign(best, { win: pay, sym: cand, n, m });
  }
  return best;
}

const ltrAt = (i) => i;

function evalLines(cfg, grid, mults) {
  const wins = [];
  const lineBet = 1 / cfg.lines.length;
  const R = cfg.reels;
  const rtlAt = (i) => R - 1 - i;
  cfg.lines.forEach((line, li) => {
    const ids = line.map((row, reel) => grid[reel][row]);
    const best = lineBest(cfg, ids, ltrAt, line, mults, lineBet);
    if (best.win > 0) {
      wins.push({ sym: best.sym, count: best.n, line: li, win: r4(best.win), mult: best.m > 1 ? best.m : undefined, pos: line.slice(0, best.n).map((row, reel) => [reel, row]) });
    }
    // right to left. A whole-line combination is the same from both sides: if either reading spans the line,
    // the left-to-right reading has already paid the best of it.
    if (cfg.bothWays && best.n < R) {
      const back = lineBest(cfg, ids.slice().reverse(), rtlAt, line, mults, lineBet);
      if (back.win > 0 && back.n < R) {
        const pos = Array.from({ length: back.n }, (_, i) => [R - 1 - i, line[R - 1 - i]]);
        wins.push({ sym: back.sym, count: back.n, line: li, win: r4(back.win), mult: back.m > 1 ? back.m : undefined, pos, rtl: true });
      }
    }
  });
  return wins;
}

function evalWays(cfg, grid, mults) {
  const wins = [];
  for (const sym of cfg.symbols) {
    if (sym.wild || sym.scatter || sym.mult || !sym.pays) continue;
    let ways = 1;
    const pos = [];
    let n = 0;
    for (let r = 0; r < cfg.reels; r++) {
      let w = 0;
      grid[r].forEach((id, c) => {
        const cw = cellWeight(cfg, id, sym.id, mults, r, c);
        if (cw) {
          w += cw;
          pos.push([r, c]);
        }
      });
      if (!w) break;
      ways *= w;
      n++;
    }
    const pay = sym.pays[n] ?? 0;
    if (pay > 0) wins.push({ sym: sym.id, count: n, ways, win: r4((pay * ways) / cfg.waysDivisor), pos: pos.filter(([r]) => r < n) });
  }
  return wins;
}

function tierPay(sym, size) {
  let pay = 0;
  for (const [tier, p] of Object.entries(sym.pays)) if (size >= Number(tier)) pay = p;
  return pay;
}

/** pay-anywhere: N of a symbol anywhere on the grid */
function evalAnywhere(cfg, grid) {
  const groups = {};
  grid.forEach((col, r) =>
    col.forEach((id, c) => {
      const s = cfg.byId[id];
      if (s.scatter || s.mult) return;
      (groups[id] ||= []).push([r, c]);
    })
  );
  const wins = [];
  for (const [id, pos] of Object.entries(groups)) {
    const pay = tierPay(cfg.byId[id], pos.length);
    if (pay > 0) wins.push({ sym: id, count: pos.length, win: r4(pay), pos });
  }
  return wins;
}

/** connected clusters (4-neighbour) */
function evalAdjacent(cfg, grid) {
  const seen = new Set();
  const wins = [];
  for (let r = 0; r < cfg.reels; r++) {
    for (let c = 0; c < cfg.rows; c++) {
      const id = grid[r][c];
      const s = cfg.byId[id];
      if (seen.has(key(r, c)) || s.scatter || s.mult) continue;
      const pos = [];
      const q = [[r, c]];
      seen.add(key(r, c));
      while (q.length) {
        const [x, y] = q.pop();
        pos.push([x, y]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= cfg.reels || ny >= cfg.rows) continue;
          if (seen.has(key(nx, ny)) || grid[nx][ny] !== id) continue;
          seen.add(key(nx, ny));
          q.push([nx, ny]);
        }
      }
      const pay = tierPay(s, pos.length);
      if (pay > 0) wins.push({ sym: id, count: pos.length, win: r4(pay), pos });
    }
  }
  return wins;
}

/** Lines / ways: one spin of the reels with every modifier, in the order the client animates them. */
function playReels(cfg, rng, inFs, fsState, force) {
  const step = {};
  // walking wilds step one reel to the left before the reels spin; the ones on reel 1 walk off
  const walking = inFs && cfg.walkingWilds ? fsState.walking.map(([r, c]) => [r - 1, c]).filter(([r]) => r >= 0) : null;
  let fixed = inFs && cfg.stickyWilds ? fsState.sticky : null;
  if (walking?.length) fixed = new Set([...(fixed ?? []), ...walking.map(([r, c]) => key(r, c))]);
  let grid = makeGrid(cfg, rng, inFs, fixed, force);
  if (cfg.mysteryId && grid.some((col) => col.includes(cfg.mysteryId))) {
    const as = rng.pickWeighted(cfg.mysteryPool).id;
    step.pre = grid.map((c) => c.slice());
    step.mysteryAs = as;
    grid = grid.map((col) => col.map((id) => (id === cfg.mysteryId ? as : id)));
  }
  if (cfg.expandWild) {
    const expanded = [];
    grid.forEach((col, r) => col.some((id) => cfg.byId[id].wild) && expanded.push(r));
    if (expanded.length) {
      step.pre ||= grid.map((c) => c.slice());
      step.expanded = expanded;
      grid = grid.map((col, r) => (expanded.includes(r) ? col.map(() => cfg.wildId) : col));
    }
  }
  let mults = null;
  if (cfg.wildMult) {
    const list = [];
    grid.forEach((col, r) =>
      col.forEach((id, c) => {
        if (cfg.byId[id].wild) list.push({ pos: [r, c], value: cfg.wildMult[Math.floor(rng.next() * cfg.wildMult.length)] });
      })
    );
    if (list.length) {
      mults = new Map(list.map((x) => [key(x.pos[0], x.pos[1]), x.value]));
      step.wildMults = list;
    }
  }
  if (inFs && cfg.stickyWilds) {
    grid.forEach((col, r) => col.forEach((id, c) => cfg.byId[id].wild && fsState.sticky.add(key(r, c))));
    step.sticky = [...fsState.sticky].map((k) => k.split(':').map(Number));
  }
  if (walking) {
    const on = new Set(walking.map(([r, c]) => key(r, c)));
    grid.forEach((col, r) =>
      col.forEach((id, c) => {
        if (!cfg.byId[id].wild || on.has(key(r, c))) return;
        on.add(key(r, c));
        walking.push([r, c]);
      })
    );
    fsState.walking = walking;
    step.walking = walking.map(([r, c]) => [r, c]);
  }
  const wins = cfg.mode === 'lines' ? evalLines(cfg, grid, mults) : evalWays(cfg, grid, mults);
  const scatters = countScatters(cfg, step.pre ?? grid);
  let win = wins.reduce((s, w) => s + w.win, 0);
  const scSym = cfg.symbols.find((s) => s.scatter);
  const scPay = scSym?.pays?.[Math.min(scatters.length, 5)] ?? 0;
  if (scPay) {
    wins.push({ sym: scSym.id, count: scatters.length, win: scPay, pos: scatters, scatter: true });
    win += scPay;
  }
  const mult = inFs ? (cfg.fsMultiplier ? fsState.mult : cfg.fs?.mult ?? 1) : 1;
  const spin = { steps: [{ ...step, grid, wins, win: r4(win) }], win: r4(win * mult), mult, scatters: scatters.length };
  if (inFs && cfg.fsMultiplier) {
    if (win > 0) fsState.mult = Math.min(fsState.mult + 1, cfg.fsMultMax ?? Infinity);
    spin.multNext = fsState.mult;
  }
  return spin;
}

/** One paid spin (base or free). Returns { steps, win, scatters, … } */
function playSpin(cfg, rng, inFs, fsState, force = 0) {
  if (cfg.mode === 'lines' || cfg.mode === 'ways') return playReels(cfg, rng, inFs, fsState, force);

  // tumble modes
  const evaluate = cfg.mode === 'adjacent' ? evalAdjacent : evalAnywhere;
  let grid = makeGrid(cfg, rng, inFs, null, force);
  const steps = [];
  let win = 0;
  for (let i = 0; i < 60; i++) {
    const wins = evaluate(cfg, grid);
    const cascade = cfg.cascadeMult && (inFs || cfg.cascadeBase) ? i + 1 : 1;
    const stepWin = wins.reduce((s, w) => s + w.win, 0) * cascade;
    steps.push({ grid: grid.map((c) => c.slice()), wins, win: r4(stepWin), cascade: cascade > 1 ? cascade : undefined });
    if (!wins.length) break;
    win += stepWin;
    const remove = new Set(wins.flatMap((w) => w.pos.map(([r, c]) => key(r, c))));
    grid = grid.map((col, r) => {
      const kept = col.filter((_, c) => !remove.has(key(r, c)));
      const fresh = [];
      while (kept.length + fresh.length < cfg.rows) fresh.push(pickSymbol(cfg, rng, r, null, inFs));
      return [...fresh, ...kept];
    });
  }
  const finalGrid = steps[steps.length - 1].grid;
  const scatters = countScatters(cfg, finalGrid).length;
  const scSym = cfg.symbols.find((s) => s.scatter);
  const scPay = scSym?.pays?.[Math.min(scatters, 6)] ?? 0;
  const mults = [];
  finalGrid.forEach((col, r) =>
    col.forEach((id, c) => {
      const s = cfg.byId[id];
      if (s.mult) mults.push({ pos: [r, c], value: s.mult[Math.floor(rng.next() * s.mult.length)] });
    })
  );
  const multSum = mults.reduce((s, m) => s + m.value, 0);
  let total = win;
  if (total > 0 && multSum > 0) total *= multSum;
  total += scPay;
  return { steps, win: r4(total), baseWin: r4(win), scatterWin: scPay, mults, multSum, scatters };
}

/**
 * A full round: base spin plus any free spins. `opts.buy` (machines with free spins only) forces the
 * trigger: the base grid holds exactly fs.trigger scatters. The result is capped at cfg.maxWin × stake.
 */
export function spinSlot(cfg, rng, opts = {}) {
  const buy = !!(opts.buy && cfg.fs);
  const base = playSpin(cfg, rng, false, null, buy ? cfg.fs.trigger : 0);
  let total = base.win;
  let freeSpins = null;
  if (cfg.fs && base.scatters >= cfg.fs.trigger) {
    freeSpins = [];
    const fsState = { sticky: new Set(), walking: [], mult: 1 };
    let remaining = cfg.fs.spins;
    let awarded = cfg.fs.spins;
    while (remaining > 0 && freeSpins.length < 60) {
      remaining--;
      const s = playSpin(cfg, rng, true, fsState);
      if (cfg.fs.retrigger && s.scatters >= (cfg.fs.retriggerOn ?? cfg.fs.trigger)) {
        remaining += cfg.fs.retrigger;
        awarded += cfg.fs.retrigger;
        s.retrigger = cfg.fs.retrigger;
      }
      freeSpins.push(s);
      total += s.win;
    }
    freeSpins.awarded = awarded;
  }
  let multiplier = total * cfg.scale;
  const capped = multiplier > cfg.maxWin;
  if (capped) multiplier = cfg.maxWin;
  const out = {
    multiplier: Math.floor(multiplier * 100) / 100,
    scale: cfg.scale,
    base,
    freeSpins,
    freeSpinsAwarded: freeSpins ? freeSpins.awarded : 0,
    capped,
  };
  if (buy) out.buy = true;
  return out;
}

export function prepare(cfg) {
  cfg.byId = Object.fromEntries(cfg.symbols.map((s) => [s.id, s]));
  cfg.wildId = cfg.symbols.find((s) => s.wild)?.id;
  cfg.scatterId = cfg.symbols.find((s) => s.scatter)?.id;
  if (cfg.mode === 'lines') cfg.lines ||= cfg.reels === 3 ? LINES_3x3 : LINES_5x3;
  cfg.maxWin ||= 5000;
  cfg.scale ||= 1;
  cfg.rtp ||= 96.5;
  const mystery = cfg.symbols.find((s) => s.mystery);
  if (mystery) {
    // boxes reveal one regular paying symbol (equal odds) or, with probability mysteryWild, the wild
    const regular = cfg.symbols.filter((s) => s.pays && !s.wild && !s.scatter && !s.mult && !s.mystery);
    const pw = cfg.wildId ? cfg.mysteryWild ?? 0 : 0;
    cfg.mysteryId = mystery.id;
    cfg.mysteryPool = [...regular.map((s) => ({ id: s.id, w: (1 - pw) / regular.length })), ...(pw > 0 ? [{ id: cfg.wildId, w: pw }] : [])];
  }
  if (!cfg.buyCost || !cfg.fs) delete cfg.buyCost;
  if (!cfg.pools) Object.defineProperty(cfg, 'pools', { value: new Map(), enumerable: false });
  return cfg;
}

/** Public, display-friendly config (paytable in "x total bet", already scaled). */
export function publicConfig(cfg) {
  const unit = cfg.mode === 'lines' ? 1 / cfg.lines.length : cfg.mode === 'ways' ? 1 / cfg.waysDivisor : 1;
  const multSymbols = cfg.symbols.some((s) => s.mult);
  return {
    id: cfg.id,
    name: cfg.name,
    tagline: cfg.tagline,
    mode: cfg.mode,
    reels: cfg.reels,
    rows: cfg.rows,
    theme: cfg.theme,
    volatility: cfg.volatility,
    maxWin: cfg.maxWin,
    rtp: cfg.rtp,
    isNew: !!cfg.isNew,
    features: [
      cfg.bothWays && 'Pays both ways',
      cfg.mysteryId && 'Mystery symbols',
      cfg.walkingWilds && 'Walking wilds',
      cfg.fsMultiplier && 'Rising multiplier',
      cfg.expandWild && 'Expanding wilds',
      cfg.wildMult && `Wild ×${Math.min(...cfg.wildMult)}–×${Math.max(...cfg.wildMult)}`,
      cfg.stickyWilds && 'Sticky wilds in free spins',
      cfg.cascadeMult && 'Cascade multiplier',
      multSymbols && 'Multiplier symbols',
      cfg.mode === 'adjacent' && 'Connected clusters',
      cfg.mode === 'cluster' && 'Pay anywhere',
      cfg.fs && 'Free spins',
      cfg.buyCost && 'Bonus buy',
    ].filter(Boolean),
    expandWild: !!cfg.expandWild,
    wildMult: cfg.wildMult,
    stickyWilds: !!cfg.stickyWilds,
    cascadeMult: !!cfg.cascadeMult,
    cascadeBase: !!cfg.cascadeBase,
    bothWays: !!cfg.bothWays,
    walkingWilds: !!cfg.walkingWilds,
    fsMultiplier: !!cfg.fsMultiplier,
    fsMultMax: cfg.fsMultiplier ? cfg.fsMultMax : undefined,
    mysteryWild: cfg.mysteryId ? cfg.mysteryWild ?? 0 : undefined,
    buyCost: cfg.buyCost,
    lines: cfg.mode === 'lines' ? cfg.lines : undefined,
    ways: cfg.mode === 'ways' ? cfg.rows ** cfg.reels : undefined,
    fs: cfg.fs,
    symbols: cfg.symbols.map((s) => ({
      id: s.id,
      e: s.e,
      t: s.t,
      color: s.color,
      wild: !!s.wild,
      scatter: !!s.scatter,
      mystery: !!s.mystery,
      mult: s.mult,
      pays: s.pays
        ? Object.fromEntries(Object.entries(s.pays).map(([k, v]) => [k, Math.round(v * (s.scatter ? 1 : unit) * cfg.scale * 100) / 100]))
        : undefined,
    })),
  };
}
