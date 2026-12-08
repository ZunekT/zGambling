import { db, tx, getSettings } from './db.js';
import { createRng, hashSeed } from './fair.js';
import { HttpError } from './auth.js';
import { pushBet } from './live.js';

export const toCents = (coins) => Math.round(Number(coins) * 100);
export const fromCents = (c) => Math.round(c) / 100;

const getUser = db.prepare('SELECT * FROM users WHERE id = ?');
const bumpNonce = db.prepare('UPDATE users SET nonce = nonce + 1 WHERE id = ?');
const debit = db.prepare('UPDATE users SET balance = balance - ? WHERE id = ? AND balance >= ?');
const settle = db.prepare(
  'UPDATE users SET balance = balance + ?, total_wagered = total_wagered + ?, total_won = total_won + ?, bets_count = bets_count + 1 WHERE id = ?'
);
const insertBet = db.prepare(
  'INSERT INTO bets(user_id, game, amount, multiplier, payout, created_at, nonce, details) VALUES(?,?,?,?,?,?,?,?)'
);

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
  const r = debit.run(cents, userId, cents);
  if (r.changes === 0) throw new HttpError(400, 'Insufficient balance');
}

/** Records a finished bet (stake already debited), credits payout and broadcasts. */
export function finishBet(user, game, amount, multiplier, payout, nonce, details) {
  settle.run(payout, amount, payout, user.id);
  const now = Date.now();
  const r = insertBet.run(user.id, game, amount, multiplier, payout, now, nonce, details ? JSON.stringify(details) : null);
  const bet = {
    id: Number(r.lastInsertRowid),
    user: user.username,
    game,
    amount: fromCents(amount),
    multiplier,
    payout: fromCents(payout),
    time: now,
  };
  setImmediate(() => pushBet(bet));
  return { betId: bet.id, balance: fromCents(getUser.get(user.id).balance) };
}

/**
 * Instant (single round-trip) bet.
 * resolve(rng) -> { multiplier, ...details }
 */
export function instantBet(user, game, rawAmount, resolve) {
  assertGameEnabled(game);
  const amount = parseAmount(rawAmount);
  return tx(() => {
    debitStake(user.id, amount);
    const { rng, fair } = takeRng(user.id);
    const result = resolve(rng);
    const multiplier = Math.max(0, result.multiplier);
    const payout = Math.floor(amount * multiplier);
    const { balance, betId } = finishBet(user, game, amount, multiplier, payout, fair.nonce, result.log ?? null);
    delete result.log;
    return { ...result, multiplier, amount: fromCents(amount), payout: fromCents(payout), balance, betId, fair };
  });
}

// ---- Stateful games (mines, crossing) ----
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
