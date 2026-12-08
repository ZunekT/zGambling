// Generic slot engine. All wins are expressed as multiples of the total bet.
//
// Modes
//   lines     fixed paylines, left to right
//   ways      243/1024 ways (adjacent reels from the left, any row)
//   cluster   pay-anywhere (8+ of a symbol anywhere) with tumbles and multiplier bombs
//   adjacent  connected clusters (4-neighbour, 5+) with tumbles and a cascade multiplier
// Modifiers (lines / ways)
//   expandWild   a wild that lands expands to cover its whole reel
//   wildMult     wilds carry a random multiplier (multiplies every win passing through them)
//   stickyWilds  during free spins every wild that lands stays for the rest of the feature

export const LINES_5x3 = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 2, 2, 2, 0],
];
export const LINES_3x3 = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];

const r4 = (x) => Math.round(x * 10000) / 10000;
const key = (r, c) => `${r}:${c}`;

function pickSymbol(cfg, rng, reel, grid, inFs) {
  const pool = cfg.symbols.filter((s) => {
    if (s.mult && !(inFs || cfg.multInBase)) return false;
    if (s.wild && cfg.wildReels && !cfg.wildReels.includes(reel)) return false;
    if (s.scatter && cfg.mode !== 'cluster' && cfg.mode !== 'adjacent' && grid?.[reel]?.some((id) => cfg.byId[id].scatter)) return false;
    return true;
  });
  return rng.pickWeighted(pool).id;
}

function makeGrid(cfg, rng, inFs, sticky) {
  const grid = [];
  for (let r = 0; r < cfg.reels; r++) {
    grid.push([]);
    for (let c = 0; c < cfg.rows; c++) {
      if (sticky?.has(key(r, c))) grid[r].push(cfg.wildId);
      else grid[r].push(pickSymbol(cfg, rng, r, grid, inFs));
    }
  }
  return grid;
}

function countScatters(cfg, grid) {
  const pos = [];
  grid.forEach((col, r) => col.forEach((id, c) => cfg.byId[id].scatter && pos.push([r, c])));
  return pos;
}

/** weight of a cell for symbol `sym`: 0 no match, 1 match, n for a multiplier wild. */
const cellWeight = (cfg, id, symId, mults, r, c) => (id === symId ? 1 : cfg.byId[id].wild ? mults?.get(key(r, c)) ?? 1 : 0);

function evalLines(cfg, grid, mults) {
  const wins = [];
  const lineBet = 1 / cfg.lines.length;
  cfg.lines.forEach((line, li) => {
    const ids = line.map((row, reel) => grid[reel][row]);
    const best = { win: 0 };
    const first = ids.find((id) => !cfg.byId[id].wild);
    const candidates = new Set([first, ids[0]].filter(Boolean));
    for (const cand of candidates) {
      const sym = cfg.byId[cand];
      if (sym.scatter) continue;
      let n = 0;
      let m = 1;
      for (let reel = 0; reel < ids.length; reel++) {
        const id = ids[reel];
        if (id === cand || cfg.byId[id].wild) {
          n++;
          if (cfg.byId[id].wild && mults) m *= mults.get(key(reel, line[reel])) ?? 1;
        } else break;
      }
      const pay = (sym.pays?.[n] ?? 0) * lineBet * m;
      if (pay > best.win) Object.assign(best, { win: pay, sym: cand, n, m });
    }
    if (best.win > 0) {
      wins.push({ sym: best.sym, count: best.n, line: li, win: r4(best.win), mult: best.m > 1 ? best.m : undefined, pos: line.slice(0, best.n).map((row, reel) => [reel, row]) });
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

/** One paid spin (base or free). Returns { steps, win, scatters, … } */
function playSpin(cfg, rng, inFs, fsState) {
  if (cfg.mode === 'lines' || cfg.mode === 'ways') {
    let grid = makeGrid(cfg, rng, inFs, inFs && cfg.stickyWilds ? fsState.sticky : null);
    const step = {};
    if (cfg.expandWild) {
      const expanded = [];
      grid.forEach((col, r) => col.some((id) => cfg.byId[id].wild) && expanded.push(r));
      if (expanded.length) {
        step.pre = grid.map((c) => c.slice());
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
    const wins = cfg.mode === 'lines' ? evalLines(cfg, grid, mults) : evalWays(cfg, grid, mults);
    const scatters = countScatters(cfg, step.pre ?? grid);
    let win = wins.reduce((s, w) => s + w.win, 0);
    const scSym = cfg.symbols.find((s) => s.scatter);
    const scPay = scSym?.pays?.[Math.min(scatters.length, 5)] ?? 0;
    if (scPay) {
      wins.push({ sym: scSym.id, count: scatters.length, win: scPay, pos: scatters, scatter: true });
      win += scPay;
    }
    const mult = inFs ? cfg.fs?.mult ?? 1 : 1;
    return { steps: [{ ...step, grid, wins, win: r4(win) }], win: r4(win * mult), mult, scatters: scatters.length };
  }

  // tumble modes
  const evaluate = cfg.mode === 'adjacent' ? evalAdjacent : evalAnywhere;
  let grid = makeGrid(cfg, rng, inFs);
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

export function spinSlot(cfg, rng) {
  const base = playSpin(cfg, rng, false);
  let total = base.win;
  let freeSpins = null;
  if (cfg.fs && base.scatters >= cfg.fs.trigger) {
    freeSpins = [];
    const fsState = { sticky: new Set() };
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
  return {
    multiplier: Math.floor(multiplier * 100) / 100,
    scale: cfg.scale,
    base,
    freeSpins,
    freeSpinsAwarded: freeSpins ? freeSpins.awarded : 0,
    capped,
  };
}

export function prepare(cfg) {
  cfg.byId = Object.fromEntries(cfg.symbols.map((s) => [s.id, s]));
  cfg.wildId = cfg.symbols.find((s) => s.wild)?.id;
  if (cfg.mode === 'lines') cfg.lines ||= cfg.reels === 3 ? LINES_3x3 : LINES_5x3;
  cfg.maxWin ||= 5000;
  cfg.scale ||= 1;
  cfg.rtp ||= 96.5;
  return cfg;
}

/** Public, display-friendly config (paytable in "x total bet", already scaled). */
export function publicConfig(cfg) {
  const unit = cfg.mode === 'lines' ? 1 / cfg.lines.length : cfg.mode === 'ways' ? 1 / cfg.waysDivisor : 1;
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
      cfg.expandWild && 'Expanding wilds',
      cfg.wildMult && `Wild ×${Math.min(...cfg.wildMult)}–×${Math.max(...cfg.wildMult)}`,
      cfg.stickyWilds && 'Sticky wilds in free spins',
      cfg.cascadeMult && 'Cascade multiplier',
      cfg.mode === 'adjacent' && 'Connected clusters',
      cfg.mode === 'cluster' && 'Pay anywhere',
      cfg.fs && 'Free spins',
    ].filter(Boolean),
    expandWild: !!cfg.expandWild,
    wildMult: cfg.wildMult,
    stickyWilds: !!cfg.stickyWilds,
    cascadeMult: !!cfg.cascadeMult,
    cascadeBase: !!cfg.cascadeBase,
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
      mult: s.mult,
      pays: s.pays
        ? Object.fromEntries(Object.entries(s.pays).map(([k, v]) => [k, Math.round(v * (s.scatter ? 1 : unit) * cfg.scale * 100) / 100]))
        : undefined,
    })),
  };
}
