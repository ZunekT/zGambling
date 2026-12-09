import { db, tx, getSettings } from './db.js';
import { createRng, hashSeed } from './fair.js';
import { HttpError } from './auth.js';
import { pushBet } from './live.js';
import { levelFor, rewardFor } from './levels.js';
import { systemChat } from './chat.js';
import { onBet, assertCanBet } from './rewards.js';

export const toCents = (coins) => Math.round(Number(coins) * 100);
export const fromCents = (c) => Math.round(c) / 100;

const getUser = db.prepare('SELECT * FROM users WHERE id = ?');
const bumpNonce = db.prepare('UPDATE users SET nonce = nonce + 1 WHERE id = ?');
const debit = db.prepare('UPDATE users SET balance = balance - ? WHERE id = ? AND balance >= ?');
const settle = db.prepare(
  'UPDATE users SET balance = balance + ?, total_wagered = total_wagered + ?, total_won = total_won + ?, bets_count = bets_count + 1 WHERE id = ?'
);
const credit = db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?');
const insertBet = db.prepare(
  'INSERT INTO bets(user_id, game, amount, multiplier, payout, created_at, nonce, details) VALUES(?,?,?,?,?,?,?,?)'
);
const logTx = db.prepare("INSERT INTO transactions(user_id, kind, amount, reason, created_at) VALUES(?, ?, ?, ?, ?)");

export function assertGameEnabled(game) {
  const s = getSettings();
  const key = game.startsWith('slot:') ? 'slots' : game;
  if (s.disabledGames.includes(key) || s.disabledGames.includes(game)) {
    throw new HttpError(403, 'This game is temporarily disabled');
  }
}

/** Validates a bet amount (coins) and returns cents. */
export function parseAmount(amount) {
  const s = getSettings();
  const n = Number(amount);
  if (!Number.isFinite(n)) throw new HttpError(400, 'Invalid bet amount');
  const cents = toCents(n);
  if (cents < toCents(s.minBet)) throw new HttpError(400, `Minimum bet is ${s.minBet}`);
  if (cents > toCents(s.maxBet)) throw new HttpError(400, `Maximum bet is ${s.maxBet}`);
  return cents;
}

/** Take the next provably-fair RNG for a user (increments nonce). */
export function takeRng(userId) {
  const u = getUser.get(userId);
  bumpNonce.run(userId);
  return {
    rng: createRng(u.server_seed, u.client_seed, u.nonce),
    fair: { serverSeedHash: hashSeed(u.server_seed), clientSeed: u.client_seed, nonce: u.nonce },
  };
}

export function debitStake(userId, cents) {
  assertCanBet(userId, cents);
  const r = debit.run(cents, userId, cents);
  if (r.changes === 0) throw new HttpError(400, 'Insufficient balance');
}

const LABELS = {};
export const registerLabel = (game, label) => (LABELS[game] = label);

/** House edge per game (1 - RTP). Rakeback is a share of the edge on every wager. Slots register theirs from their RTP. */
const EDGES = {};
export const registerEdge = (game, edge) => (EDGES[game] = edge);
export const edgeOf = (game) => EDGES[game] ?? (game.startsWith('slot:') ? 0.035 : 0.01);
const labelOf = (game) => LABELS[game] ?? (game.startsWith('slot:') ? game.slice(5).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') : game);

/** Records a finished bet (stake already debited), credits payout, handles level-ups and broadcasts. */
export function finishBet(user, game, amount, multiplier, payout, nonce, details) {
  const before = getUser.get(user.id);
  settle.run(payout, amount, payout, user.id);
  const now = Date.now();
  const r = insertBet.run(user.id, game, amount, multiplier, payout, now, nonce, details ? JSON.stringify(details) : null);
  const bet = { id: Number(r.lastInsertRowid), user: user.username, game, amount: fromCents(amount), multiplier, payout: fromCents(payout), time: now };
  setImmediate(() => pushBet(bet));

  // level-ups
  let levelUp = null;
  const oldL = levelFor(before.total_wagered);
  const newL = levelFor(before.total_wagered + amount);
  if (newL > oldL) {
    let reward = 0;
    if (getSettings().levelRewards) {
      for (let l = oldL + 1; l <= newL; l++) reward += rewardFor(l);
      credit.run(toCents(reward), user.id);
      logTx.run(user.id, 'level', toCents(reward), `Reached level ${newL}`, now);
    }
    levelUp = { level: newL, reward };
    if (newL % 5 === 0) setImmediate(() => systemChat(`${user.username} just reached level ${newL}.`));
  }
  if (multiplier >= 50 && payout >= 5000) {
    setImmediate(() => systemChat(`${user.username} hit ${multiplier.toFixed(2)}× on ${labelOf(game)} for ${fromCents(payout).toLocaleString('en-US')} coins.`));
  }
  // VIP / rakeback / missions / achievements / jackpot
  const rewards = onBet({ before, game, amount, payout, multiplier, nonce, details, edge: edgeOf(game) });
  return { betId: bet.id, balance: fromCents(getUser.get(user.id).balance), levelUp, rewards };
}

/** Instant (single round-trip) bet. resolve(rng) -> { multiplier, ...details } */
export function instantBet(user, game, rawAmount, resolve) {
  assertGameEnabled(game);
  const amount = parseAmount(rawAmount);
  return tx(() => {
    debitStake(user.id, amount);
    const { rng, fair } = takeRng(user.id);
    const result = resolve(rng);
    const multiplier = Math.max(0, result.multiplier);
    // the epsilon keeps float noise (0.5237 × 10000 = 5236.9999…) from shaving a cent off a payout
    const payout = Math.floor(amount * multiplier + 1e-6);
    const fin = finishBet(user, game, amount, multiplier, payout, fair.nonce, result.log ?? null);
    delete result.log;
    return { ...result, multiplier, amount: fromCents(amount), payout: fromCents(payout), ...fin, fair };
  });
}

/**
 * Multi-area bet (roulette, baccarat, sic bo…).
 * bets: { area: coins }, validate(area) -> bool, resolve(rng) -> { pays: { area: multiplier }, ...details }
 */
export function multiBet(user, game, rawBets, validate, resolve) {
  assertGameEnabled(game);
  const s = getSettings();
  const bets = {};
  let total = 0;
  for (const [k, v] of Object.entries(rawBets ?? {})) {
    const c = toCents(v);
    if (!Number.isFinite(c) || c <= 0) continue;
    if (!validate(k)) throw new HttpError(400, `Unknown bet "${k}"`);
    bets[k] = c;
    total += c;
  }
  if (!total) throw new HttpError(400, 'Place at least one chip');
  if (total < toCents(s.minBet)) throw new HttpError(400, `Minimum bet is ${s.minBet}`);
  if (total > toCents(s.maxBet)) throw new HttpError(400, `Maximum bet is ${s.maxBet}`);
  if (Object.keys(bets).length > 60) throw new HttpError(400, 'Too many bets');
  return tx(() => {
    debitStake(user.id, total);
    const { rng, fair } = takeRng(user.id);
    const result = resolve(rng);
    let payout = 0;
    const lines = {};
    for (const [k, c] of Object.entries(bets)) {
      const m = result.pays[k] ?? 0;
      const p = Math.floor(c * m);
      lines[k] = fromCents(p);
      payout += p;
    }
    const multiplier = Math.round((payout / total) * 10000) / 10000;
    const fin = finishBet(user, game, total, multiplier, payout, fair.nonce, { bets: Object.keys(bets).length });
    delete result.pays;
    return { ...result, lines, multiplier, amount: fromCents(total), payout: fromCents(payout), ...fin, fair };
  });
}

// ---- Stateful games ----
const getActive = db.prepare('SELECT state FROM active_games WHERE user_id = ? AND game = ?');
const putActive = db.prepare(
  'INSERT INTO active_games(user_id, game, state, created_at) VALUES(?,?,?,?) ON CONFLICT(user_id, game) DO UPDATE SET state = excluded.state'
);
const delActive = db.prepare('DELETE FROM active_games WHERE user_id = ? AND game = ?');

export const activeGame = {
  get(userId, game) {
    const r = getActive.get(userId, game);
    return r ? JSON.parse(r.state) : null;
  },
  set(userId, game, state) {
    putActive.run(userId, game, JSON.stringify(state), Date.now());
  },
  del(userId, game) {
    delActive.run(userId, game);
  },
  any(userId) {
    return !!db.prepare('SELECT 1 FROM active_games WHERE user_id = ? LIMIT 1').get(userId);
  },
};

export const balanceOf = (id) => fromCents(getUser.get(id).balance);
