import { Router } from 'express';
import { RANKS, rankIndexFor } from '../vip.js';
import { db, getSettings, tx } from '../db.js';
import { requireAuth, HttpError, publicUser } from '../auth.js';
import { hashSeed, newSeed } from '../fair.js';
import { activeGame, fromCents } from '../bank.js';
import { claimDaily } from '../rewards.js';

export const userRoutes = Router();
const DAY = 24 * 60 * 60 * 1000;

userRoutes.post('/bonus/daily', requireAuth, (req, res) => {
  const amount = claimDaily(req.user.id); // scaled by VIP rank
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)), amount });
});

userRoutes.get('/me/bets', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT id, game, amount, multiplier, payout, created_at, nonce FROM bets WHERE user_id = ? ORDER BY id DESC LIMIT 100')
    .all(req.user.id);
  res.json(rows.map((r) => ({ ...r, amount: fromCents(r.amount), payout: fromCents(r.payout) })));
});

userRoutes.get('/me/stats', requireAuth, (req, res) => {
  const perGame = db
    .prepare('SELECT game, COUNT(*) AS bets, SUM(amount) AS wagered, SUM(payout) AS paid, MAX(multiplier) AS best FROM bets WHERE user_id = ? GROUP BY game ORDER BY wagered DESC')
    .all(req.user.id)
    .map((r) => ({ ...r, wagered: fromCents(r.wagered), paid: fromCents(r.paid) }));
  const history = db
    .prepare('SELECT payout - amount AS profit FROM bets WHERE user_id = ? ORDER BY id DESC LIMIT 200')
    .all(req.user.id)
    .reverse();
  let acc = 0;
  const curve = history.map((h, i) => ({ i, profit: fromCents((acc += h.profit)) }));
  res.json({ perGame, curve });
});

// ---- provably fair ----
userRoutes.get('/fair', requireAuth, (req, res) => {
  const u = req.user;
  res.json({ serverSeedHash: hashSeed(u.server_seed), clientSeed: u.client_seed, nonce: u.nonce });
});

userRoutes.post('/fair/client-seed', requireAuth, (req, res) => {
  const seed = String(req.body.clientSeed || '').trim();
  if (!/^[\w-]{1,64}$/.test(seed)) throw new HttpError(400, 'Client seed: 1-64 chars, letters/digits/_/-');
  if (activeGame.any(req.user.id)) throw new HttpError(400, 'Finish your active games first');
  db.prepare('UPDATE users SET client_seed = ? WHERE id = ?').run(seed, req.user.id);
  res.json({ clientSeed: seed });
});

userRoutes.post('/fair/rotate', requireAuth, (req, res) => {
  if (activeGame.any(req.user.id)) throw new HttpError(400, 'Finish your active games first');
  const u = req.user;
  const next = newSeed();
  db.prepare('UPDATE users SET server_seed = ?, nonce = 0 WHERE id = ?').run(next, u.id);
  res.json({
    previous: { serverSeed: u.server_seed, serverSeedHash: hashSeed(u.server_seed), clientSeed: u.client_seed, nonce: u.nonce },
    current: { serverSeedHash: hashSeed(next), clientSeed: u.client_seed, nonce: 0 },
  });
});

// ---- public ----
userRoutes.get('/config', (_req, res) => {
  const s = getSettings();
  res.json({
    minBet: s.minBet, maxBet: s.maxBet, dailyBonus: s.dailyBonus, announcement: s.announcement, disabledGames: s.disabledGames, chatEnabled: s.chatEnabled,
    features: { rakeback: s.rakebackEnabled, reloads: s.reloadsEnabled, missions: s.missionsEnabled, jackpot: s.jackpotEnabled, race: s.raceEnabled, tips: s.tipsEnabled, rain: s.rainEnabled, referrals: s.referralsEnabled },
  });
});

userRoutes.get('/stats/games', (_req, res) => {
  const since = Date.now() - 7 * 24 * 3600 * 1000;
  const rows = db.prepare('SELECT game, COUNT(*) AS bets, COALESCE(MAX(multiplier),0) AS best FROM bets WHERE created_at > ? GROUP BY game').all(since);
  res.json(Object.fromEntries(rows.map((r) => [r.game, { bets: r.bets, best: r.best }])));
});

userRoutes.get('/leaderboard', (_req, res) => {
  const rk = (cents) => RANKS[rankIndexFor(cents)].key;
  const rich = db.prepare('SELECT username, balance, total_wagered FROM users WHERE banned = 0 ORDER BY balance DESC LIMIT 10').all();
  const whales = db.prepare('SELECT username, total_wagered, bets_count FROM users WHERE banned = 0 AND total_wagered > 0 ORDER BY total_wagered DESC LIMIT 10').all();
  const wins = db
    .prepare('SELECT b.multiplier, b.amount, b.payout, b.game, b.created_at, u.username, u.total_wagered AS tw FROM bets b JOIN users u ON u.id = b.user_id WHERE b.payout > 0 ORDER BY b.payout DESC LIMIT 10')
    .all();
  const lucky = db
    .prepare('SELECT b.multiplier, b.amount, b.payout, b.game, b.created_at, u.username, u.total_wagered AS tw FROM bets b JOIN users u ON u.id = b.user_id WHERE b.payout > 0 ORDER BY b.multiplier DESC, b.payout DESC LIMIT 10')
    .all();
  const stats = db.prepare('SELECT COUNT(*) AS bets, COALESCE(SUM(amount),0) AS wagered, COALESCE(MAX(multiplier),0) AS best FROM bets').get();
  const users = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  const hit = (w) => ({ username: w.username, game: w.game, multiplier: w.multiplier, amount: fromCents(w.amount), payout: fromCents(w.payout), time: w.created_at, rank: rk(w.tw) });
  res.json({
    rich: rich.map((r) => ({ username: r.username, balance: fromCents(r.balance), rank: rk(r.total_wagered) })),
    whales: whales.map((r) => ({ username: r.username, wagered: fromCents(r.total_wagered), bets: r.bets_count, rank: rk(r.total_wagered) })),
    wins: wins.map(hit),
    lucky: lucky.map(hit),
    stats: { bets: stats.bets, wagered: fromCents(stats.wagered), best: stats.best, users },
  });
});
