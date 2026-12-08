import { Router } from 'express';
import { requireAuth, HttpError } from '../auth.js';
import {
  instantBet, parseAmount, assertGameEnabled, takeRng, debitStake, finishBet, activeGame, fromCents,
} from '../bank.js';
import { tx } from '../db.js';
import {
  EDGE, round2, DIAMOND_COLORS, DIAMOND_PAYS, diamondHand, PLINKO, wheelSegments, WHEEL_COUNTS,
  minesMultiplier, CROSSING, crossingMultiplier, crossingTable,
} from './math.js';

export const originals = Router();
originals.use((req, res, next) => (req.method === 'GET' && req.path.endsWith('/table') ? next() : requireAuth(req, res, next)));

// ---------------- Coinflip ----------------
originals.post('/coinflip', (req, res) => {
  const side = req.body.side === 'tails' ? 'tails' : 'heads';
  res.json(
    instantBet(req.user, 'coinflip', req.body.amount, (rng) => {
      const result = rng.next() < 0.5 ? 'heads' : 'tails';
      const win = result === side;
      return { result, side, win, multiplier: win ? 1.98 : 0, log: { side, result } };
    })
  );
});

// ---------------- Dice ----------------
originals.post('/dice', (req, res) => {
  const target = Number(req.body.target);
  const over = req.body.mode !== 'under';
  if (!(target >= 2 && target <= 98)) throw new HttpError(400, 'Target must be between 2 and 98');
  const chance = over ? 100 - target : target;
  const payoutMult = round2((EDGE * 100) / chance);
  res.json(
    instantBet(req.user, 'dice', req.body.amount, (rng) => {
      const roll = Math.floor(rng.next() * 10001) / 100;
      const win = over ? roll > target : roll < target;
      return { roll, target, mode: over ? 'over' : 'under', chance, win, multiplier: win ? payoutMult : 0, payoutMultiplier: payoutMult, log: { roll, target, over } };
    })
  );
});

// ---------------- Limbo ----------------
originals.post('/limbo', (req, res) => {
  const target = round2(Number(req.body.target));
  if (!(target >= 1.01 && target <= 1000000)) throw new HttpError(400, 'Target must be between 1.01 and 1,000,000');
  res.json(
    instantBet(req.user, 'limbo', req.body.amount, (rng) => {
      const f = rng.next();
      const result = Math.min(1000000, Math.max(1, round2(EDGE / (1 - f))));
      const win = result >= target;
      return { result, target, win, multiplier: win ? target : 0, log: { result, target } };
    })
  );
});

// ---------------- Diamonds ----------------
originals.post('/diamonds', (req, res) => {
  res.json(
    instantBet(req.user, 'diamonds', req.body.amount, (rng) => {
      const gems = Array.from({ length: 5 }, () => DIAMOND_COLORS[rng.int(DIAMOND_COLORS.length)]);
      const hand = diamondHand(gems);
      return { gems, hand, multiplier: DIAMOND_PAYS[hand], log: { gems, hand } };
    })
  );
});
originals.get('/diamonds/table', (_req, res) => res.json({ pays: DIAMOND_PAYS, colors: DIAMOND_COLORS }));

// ---------------- Plinko ----------------
originals.get('/plinko/table', (_req, res) => res.json(PLINKO));
originals.post('/plinko', (req, res) => {
  const rows = Number(req.body.rows);
  const risk = String(req.body.risk);
  const table = PLINKO[rows]?.[risk];
  if (!table) throw new HttpError(400, 'Invalid rows / risk');
  res.json(
    instantBet(req.user, 'plinko', req.body.amount, (rng) => {
      const path = Array.from({ length: rows }, () => (rng.next() < 0.5 ? 0 : 1));
      const slot = path.reduce((a, b) => a + b, 0);
      return { path, slot, rows, risk, multiplier: table.multipliers[slot], log: { rows, risk, slot } };
    })
  );
});

// ---------------- Wheel ----------------
originals.get('/wheel/table', (_req, res) => {
  const out = {};
  for (const risk of ['low', 'medium', 'high']) {
    out[risk] = {};
    for (const n of WHEEL_COUNTS) out[risk][n] = wheelSegments(risk, n);
  }
  res.json(out);
});
originals.post('/wheel', (req, res) => {
  const risk = ['low', 'medium', 'high'].includes(req.body.risk) ? req.body.risk : 'low';
  const count = Number(req.body.segments);
  if (!WHEEL_COUNTS.includes(count)) throw new HttpError(400, 'Invalid segment count');
  const segs = wheelSegments(risk, count);
  res.json(
    instantBet(req.user, 'wheel', req.body.amount, (rng) => {
      const index = rng.int(count);
      return { index, risk, segments: count, multiplier: segs[index], log: { risk, count, index } };
    })
  );
});

// ---------------- Mines ----------------
const publicMines = (s) => ({
  active: true,
  amount: fromCents(s.amount),
  mines: s.mines,
  revealed: s.revealed,
  multiplier: minesMultiplier(s.mines, s.revealed.length),
  nextMultiplier: s.revealed.length < 25 - s.mines ? minesMultiplier(s.mines, s.revealed.length + 1) : null,
});

originals.get('/mines/active', (req, res) => {
  const s = activeGame.get(req.user.id, 'mines');
  res.json(s ? publicMines(s) : { active: false });
});

originals.post('/mines/start', (req, res) => {
  assertGameEnabled('mines');
  const mines = Math.floor(Number(req.body.mines));
  if (!(mines >= 1 && mines <= 24)) throw new HttpError(400, 'Mines must be 1-24');
  const amount = parseAmount(req.body.amount);
  const out = tx(() => {
    if (activeGame.get(req.user.id, 'mines')) throw new HttpError(400, 'Finish your current game first');
    debitStake(req.user.id, amount);
    const { rng, fair } = takeRng(req.user.id);
    const minePositions = rng.shuffle(25).slice(0, mines).sort((a, b) => a - b);
    const state = { amount, mines, minePositions, revealed: [], nonce: fair.nonce, fair };
    activeGame.set(req.user.id, 'mines', state);
    return { ...publicMines(state), fair };
  });
  res.json({ ...out, balance: balanceOf(req.user.id) });
});

function endMines(user, s, won) {
  const mult = won ? minesMultiplier(s.mines, s.revealed.length) : 0;
  const payout = Math.floor(s.amount * mult);
  activeGame.del(user.id, 'mines');
  const fin = finishBet(user, 'mines', s.amount, mult, payout, s.nonce, { mines: s.mines, revealed: s.revealed, minePositions: s.minePositions });
  return { active: false, won, multiplier: mult, amount: fromCents(s.amount), payout: fromCents(payout), minePositions: s.minePositions, revealed: s.revealed, ...fin };
}

originals.post('/mines/reveal', (req, res) => {
  const tile = Math.floor(Number(req.body.tile));
  if (!(tile >= 0 && tile < 25)) throw new HttpError(400, 'Invalid tile');
  res.json(
    tx(() => {
      const s = activeGame.get(req.user.id, 'mines');
      if (!s) throw new HttpError(400, 'No active game');
      if (s.revealed.includes(tile)) throw new HttpError(400, 'Tile already revealed');
      if (s.minePositions.includes(tile)) {
        s.revealed.push(tile);
        return { hit: true, tile, ...endMines(req.user, s, false) };
      }
      s.revealed.push(tile);
      if (s.revealed.length === 25 - s.mines) return { hit: false, tile, ...endMines(req.user, s, true) };
      activeGame.set(req.user.id, 'mines', s);
      return { hit: false, tile, ...publicMines(s) };
    })
  );
});

originals.post('/mines/cashout', (req, res) => {
  res.json(
    tx(() => {
      const s = activeGame.get(req.user.id, 'mines');
      if (!s) throw new HttpError(400, 'No active game');
      if (s.revealed.length === 0) throw new HttpError(400, 'Reveal at least one tile');
      return endMines(req.user, s, true);
    })
  );
});

// ---------------- Crossing (lane runner) ----------------
originals.get('/crossing/table', (_req, res) => {
  const out = {};
  for (const d of Object.keys(CROSSING)) out[d] = { ...CROSSING[d], multipliers: crossingTable(d) };
  res.json(out);
});

const publicCrossing = (s) => ({
  active: true,
  amount: fromCents(s.amount),
  difficulty: s.difficulty,
  step: s.step,
  lanes: CROSSING[s.difficulty].lanes,
  multiplier: crossingMultiplier(s.difficulty, s.step),
  nextMultiplier: s.step < CROSSING[s.difficulty].lanes ? crossingMultiplier(s.difficulty, s.step + 1) : null,
});

originals.get('/crossing/active', (req, res) => {
  const s = activeGame.get(req.user.id, 'crossing');
  res.json(s ? publicCrossing(s) : { active: false });
});

originals.post('/crossing/start', (req, res) => {
  assertGameEnabled('crossing');
  const difficulty = req.body.difficulty in CROSSING ? req.body.difficulty : 'easy';
  const amount = parseAmount(req.body.amount);
  const out = tx(() => {
    if (activeGame.get(req.user.id, 'crossing')) throw new HttpError(400, 'Finish your current run first');
    debitStake(req.user.id, amount);
    const { rng, fair } = takeRng(req.user.id);
    const { death, lanes } = CROSSING[difficulty];
    let deathLane = lanes + 1; // survives everything
    for (let i = 1; i <= lanes; i++) {
      if (rng.next() < death) { deathLane = i; break; }
    }
    const state = { amount, difficulty, step: 0, deathLane, nonce: fair.nonce };
    activeGame.set(req.user.id, 'crossing', state);
    return { ...publicCrossing(state), fair };
  });
  res.json({ ...out, balance: balanceOf(req.user.id) });
});

function endCrossing(user, s, won) {
  const mult = won ? crossingMultiplier(s.difficulty, s.step) : 0;
  const payout = Math.floor(s.amount * mult);
  activeGame.del(user.id, 'crossing');
  const fin = finishBet(user, 'crossing', s.amount, mult, payout, s.nonce, { difficulty: s.difficulty, step: s.step, deathLane: s.deathLane });
  return { active: false, won, step: s.step, multiplier: mult, amount: fromCents(s.amount), payout: fromCents(payout), deathLane: s.deathLane, ...fin };
}

originals.post('/crossing/step', (req, res) => {
  res.json(
    tx(() => {
      const s = activeGame.get(req.user.id, 'crossing');
      if (!s) throw new HttpError(400, 'No active run');
      s.step += 1;
      if (s.step === s.deathLane) return { crashed: true, ...endCrossing(req.user, s, false) };
      if (s.step >= CROSSING[s.difficulty].lanes) return { crashed: false, ...endCrossing(req.user, s, true) };
      activeGame.set(req.user.id, 'crossing', s);
      return { crashed: false, ...publicCrossing(s) };
    })
  );
});

originals.post('/crossing/cashout', (req, res) => {
  res.json(
    tx(() => {
      const s = activeGame.get(req.user.id, 'crossing');
      if (!s) throw new HttpError(400, 'No active run');
      if (s.step === 0) throw new HttpError(400, 'Cross at least one lane');
      return endCrossing(req.user, s, true);
    })
  );
});

import { registerBlackjack, registerHilo, registerVideoPoker, registerBaccarat, registerDragonTiger } from './cards.js';
import { registerMore } from './more.js';
import { registerLabel } from '../bank.js';

registerBlackjack(originals);
registerHilo(originals);
registerVideoPoker(originals);
registerBaccarat(originals);
registerDragonTiger(originals);
registerMore(originals);

const LABELS = {
  coinflip: 'Coinflip', dice: 'Dice', limbo: 'Limbo', diamonds: 'Diamonds', plinko: 'Plinko', wheel: 'Wheel', mines: 'Mines', crossing: 'Crossing',
  crash: 'Crash', blackjack: 'Blackjack', hilo: 'Hi-Lo', videopoker: 'Video Poker', baccarat: 'Baccarat', dragontiger: 'Dragon Tiger',
  roulette: 'Roulette', sicbo: 'Sic Bo', keno: 'Keno', tower: 'Tower', pump: 'Pump', cases: 'Cases', scratch: 'Scratch', rps: 'Rock Paper Scissors',
  darts: 'Darts', cups: 'Cups', derby: 'Drone Derby', penalty: 'Penalty',
};
for (const [k, v] of Object.entries(LABELS)) registerLabel(k, v);

// classic table games keep their classic edges (used for rakeback)
import { registerEdge } from '../bank.js';
for (const [k, e] of Object.entries({ roulette: 0.027, sicbo: 0.028, baccarat: 0.012, blackjack: 0.006, videopoker: 0.005 })) registerEdge(k, e);

// ---------------- extra games: every server/games/extra/<id>.js default-exports register(router)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const extraDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'extra');
if (fs.existsSync(extraDir)) {
  for (const f of fs.readdirSync(extraDir).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort()) {
    const mod = await import(pathToFileURL(path.join(extraDir, f)).href);
    if (typeof mod.default === 'function') mod.default(originals);
  }
}

import { db } from '../db.js';
const balStmt = db.prepare('SELECT balance FROM users WHERE id = ?');
function balanceOf(id) {
  return fromCents(balStmt.get(id).balance);
}
