// Generic slot engine. All wins are expressed as multiples of the total bet.

export const LINES_5x3 = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 2, 2, 2, 0],
];
export const LINES_3x3 = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];

const r4 = (x) => Math.round(x * 10000) / 10000;

function pickSymbol(cfg, rng, reel, grid, inFs) {
  const pool = cfg.symbols.filter((s) => {
    if (s.mult && !(inFs || cfg.multInBase)) return false;
    if (s.wild && cfg.wildReels && !cfg.wildReels.includes(reel)) return false;
    if (s.scatter && cfg.mode !== 'cluster' && grid?.[reel]?.some((id) => cfg.byId[id].scatter)) return false;
    return true;
  });
  return rng.pickWeighted(pool).id;
}

function makeGrid(cfg, rng, inFs) {
  const grid = [];
  for (let r = 0; r < cfg.reels; r++) {
    grid.push([]);
    for (let c = 0; c < cfg.rows; c++) grid[r].push(pickSymbol(cfg, rng, r, grid, inFs));
  }
  return grid;
}

function countScatters(cfg, grid) {
  const pos = [];
  grid.forEach((col, r) => col.forEach((id, c) => cfg.byId[id].scatter && pos.push([r, c])));
  return pos;
}

function evalLines(cfg, grid) {
  const wins = [];
  const lineBet = 1 / cfg.lines.length;
  cfg.lines.forEach((line, li) => {
    const ids = line.map((row, reel) => grid[reel][row]);
    const best = { win: 0 };
    // candidate symbols: first non-wild symbol, and pure-wild run
    const first = ids.find((id) => !cfg.byId[id].wild);
    const candidates = new Set([first, ids[0]].filter(Boolean));
    for (const cand of candidates) {
      const sym = cfg.byId[cand];
      if (sym.scatter) continue;
      let n = 0;
      for (const id of ids) {
        if (id === cand || (cfg.byId[id].wild && !sym.scatter)) n++;
        else break;
      }
      const pay = sym.pays?.[n] ?? 0;
      if (pay * lineBet > best.win) best.win = pay * lineBet, best.sym = cand, best.n = n;
    }
    if (best.win > 0) {
      wins.push({
        sym: best.sym,
        count: best.n,
        line: li,
        win: r4(best.win),
        pos: line.slice(0, best.n).map((row, reel) => [reel, row]),
      });
    }
  });
  return wins;
}

function evalWays(cfg, grid) {
  const wins = [];
  for (const sym of cfg.symbols) {
    if (sym.wild || sym.scatter || sym.mult || !sym.pays) continue;
    let ways = 1;
    const pos = [];
    let n = 0;
    for (let r = 0; r < cfg.reels; r++) {
      const hits = [];
      grid[r].forEach((id, c) => (id === sym.id || cfg.byId[id].wild) && hits.push([r, c]));
      if (!hits.length) break;
      ways *= hits.length;
      pos.push(...hits);
      n++;
    }
    const pay = sym.pays[n] ?? 0;
    if (pay > 0) wins.push({ sym: sym.id, count: n, ways, win: r4((pay * ways) / cfg.waysDivisor), pos });
  }
  return wins;
}

function evalCluster(cfg, grid) {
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
    const sym = cfg.byId[id];
    let pay = 0;
    for (const [tier, p] of Object.entries(sym.pays)) if (pos.length >= Number(tier)) pay = p;
    if (pay > 0) wins.push({ sym: id, count: pos.length, win: r4(pay), pos });
  }
  return wins;
}

/** One paid spin (base or free). Returns { steps, win, scatters, mults } */
function playSpin(cfg, rng, inFs) {
  if (cfg.mode !== 'cluster') {
    const grid = makeGrid(cfg, rng, inFs);
    const wins = cfg.mode === 'lines' ? evalLines(cfg, grid) : evalWays(cfg, grid);
    const scatters = countScatters(cfg, grid);
    let win = wins.reduce((s, w) => s + w.win, 0);
    const scSym = cfg.symbols.find((s) => s.scatter);
    const scPay = scSym?.pays?.[Math.min(scatters.length, 5)] ?? 0;
    if (scPay) {
      wins.push({ sym: scSym.id, count: scatters.length, win: scPay, pos: scatters, scatter: true });
      win += scPay;
    }
    const mult = inFs ? cfg.fs?.mult ?? 1 : 1;
    return { steps: [{ grid, wins, win: r4(win) }], win: r4(win * mult), mult, scatters: scatters.length };
  }

  // cluster / tumble
  let grid = makeGrid(cfg, rng, inFs);
  const steps = [];
  let win = 0;
  for (let guard = 0; guard < 50; guard++) {
    const wins = evalCluster(cfg, grid);
    const stepWin = wins.reduce((s, w) => s + w.win, 0);
    steps.push({ grid: grid.map((c) => c.slice()), wins, win: r4(stepWin) });
    if (!wins.length) break;
    win += stepWin;
    const remove = new Set(wins.flatMap((w) => w.pos.map(([r, c]) => `${r}:${c}`)));
    grid = grid.map((col, r) => {
      const kept = col.filter((_, c) => !remove.has(`${r}:${c}`));
      const fresh = [];
      while (kept.length + fresh.length < cfg.rows) fresh.push(pickSymbol(cfg, rng, r, null, inFs));
      return [...fresh, ...kept];
    });
  }
  const finalGrid = steps[steps.length - 1].grid;
  const scatters = countScatters(cfg, finalGrid).length;
  const scSym = cfg.symbols.find((s) => s.scatter);
  const scPay = scSym?.pays?.[Math.min(scatters, 6)] ?? 0;
  // multiplier symbols: give each a value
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
    let remaining = cfg.fs.spins;
    let awarded = cfg.fs.spins;
    while (remaining > 0 && freeSpins.length < 60) {
      remaining--;
      const s = playSpin(cfg, rng, true);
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
        ? Object.fromEntries(
            Object.entries(s.pays).map(([k, v]) => [k, Math.round(v * (s.scatter ? 1 : unit) * cfg.scale * 100) / 100])
          )
        : undefined,
    })),
  };
}
