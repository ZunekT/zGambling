import { Router } from 'express';
import { db, getSettings, setSettings, tx } from '../db.js';
import { requireAdmin, HttpError, publicUser, hashPassword } from '../auth.js';
import { toCents, fromCents } from '../bank.js';
import { announce, broadcast } from '../live.js';
import { systemChat } from '../chat.js';
import { listPromos, createPromo, deletePromo, startRain, setJackpot, jackpotSummary, forgetUser } from '../rewards.js';

export const adminRoutes = Router();
adminRoutes.use(requireAdmin);

const userById = db.prepare('SELECT * FROM users WHERE id = ?');
const adminUser = (u) => ({ ...publicUser(u), banned: !!u.banned, nonce: u.nonce, mutedUntil: u.muted_until });
const logTx = db.prepare('INSERT INTO transactions(user_id, admin_id, kind, amount, reason, created_at) VALUES(?,?,?,?,?,?)');

adminRoutes.get('/stats', (_req, res) => {
  const totals = db
    .prepare('SELECT COUNT(*) AS bets, COALESCE(SUM(amount),0) AS wagered, COALESCE(SUM(payout),0) AS paid FROM bets')
    .get();
  const users = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(balance),0) AS bal, SUM(banned) AS banned FROM users').get();
  const since = Date.now() - 24 * 3600 * 1000;
  const today = db.prepare('SELECT COUNT(*) AS bets, COALESCE(SUM(amount),0) AS wagered, COALESCE(SUM(payout),0) AS paid, COUNT(DISTINCT user_id) AS players FROM bets WHERE created_at > ?').get(since);
  const perGame = db
    .prepare(
      "SELECT CASE WHEN game LIKE 'slot:%' THEN game ELSE game END AS game, COUNT(*) AS bets, SUM(amount) AS wagered, SUM(payout) AS paid FROM bets GROUP BY game ORDER BY wagered DESC"
    )
    .all()
    .map((g) => ({ game: g.game, bets: g.bets, wagered: fromCents(g.wagered), paid: fromCents(g.paid), profit: fromCents(g.wagered - g.paid), rtp: g.wagered ? g.paid / g.wagered : 0 }));
  const DAY = 24 * 3600 * 1000;
  const start = Math.floor(Date.now() / DAY) * DAY - 13 * DAY;
  const daily = db
    .prepare('SELECT (created_at / ?) AS d, COUNT(*) AS bets, SUM(amount) AS wagered, SUM(payout) AS paid FROM bets WHERE created_at >= ? GROUP BY d ORDER BY d')
    .all(DAY, start);
  const byDay = new Map(daily.map((r) => [Math.floor(r.d), r]));
  const chart = Array.from({ length: 14 }, (_, i) => {
    const d = Math.floor(start / DAY) + i;
    const r = byDay.get(d);
    return { day: new Date(d * DAY).toISOString().slice(5, 10), bets: r?.bets ?? 0, wagered: fromCents(r?.wagered ?? 0), profit: fromCents((r?.wagered ?? 0) - (r?.paid ?? 0)) };
  });
  res.json({
    bets: totals.bets,
    wagered: fromCents(totals.wagered),
    paid: fromCents(totals.paid),
    profit: fromCents(totals.wagered - totals.paid),
    users: users.n,
    banned: users.banned ?? 0,
    circulating: fromCents(users.bal),
    today: { bets: today.bets, wagered: fromCents(today.wagered), profit: fromCents(today.wagered - today.paid), players: today.players },
    perGame,
    chart,
  });
});

adminRoutes.get('/users', (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  const sort = { balance: 'balance DESC', wagered: 'total_wagered DESC', newest: 'id DESC', profit: '(total_won - total_wagered) DESC' }[req.query.sort] || 'id DESC';
  const rows = db.prepare(`SELECT * FROM users WHERE username LIKE ? ORDER BY ${sort} LIMIT 200`).all(q);
  res.json(rows.map(adminUser));
});

adminRoutes.get('/users/:id', (req, res) => {
  const u = userById.get(req.params.id);
  if (!u) throw new HttpError(404, 'User not found');
  const bets = db.prepare('SELECT id, game, amount, multiplier, payout, created_at FROM bets WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(u.id)
    .map((b) => ({ ...b, amount: fromCents(b.amount), payout: fromCents(b.payout) }));
  const txs = db
    .prepare('SELECT t.*, a.username AS admin FROM transactions t LEFT JOIN users a ON a.id = t.admin_id WHERE t.user_id = ? ORDER BY t.id DESC LIMIT 50')
    .all(u.id)
    .map((t) => ({ ...t, amount: fromCents(t.amount) }));
  res.json({ user: adminUser(u), bets, transactions: txs });
});

adminRoutes.post('/users/:id/balance', (req, res) => {
  const mode = req.body.mode === 'set' ? 'set' : 'add';
  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || Math.abs(amount) > 1e12) throw new HttpError(400, 'Invalid amount');
  const reason = String(req.body.reason || '').slice(0, 200) || null;
  const out = tx(() => {
    const u = userById.get(req.params.id);
    if (!u) throw new HttpError(404, 'User not found');
    const cents = toCents(amount);
    const nextBal = mode === 'set' ? cents : u.balance + cents;
    if (nextBal < 0) throw new HttpError(400, 'Balance cannot go below 0');
    db.prepare('UPDATE users SET balance = ? WHERE id = ?').run(nextBal, u.id);
    logTx.run(u.id, req.user.id, mode === 'set' ? 'admin_set' : 'admin_add', nextBal - u.balance, reason, Date.now());
    return adminUser(userById.get(u.id));
  });
  res.json(out);
});

adminRoutes.post('/users/:id/ban', (req, res) => {
  const u = userById.get(req.params.id);
  if (!u) throw new HttpError(404, 'User not found');
  if (u.id === req.user.id) throw new HttpError(400, "You can't ban yourself");
  db.prepare('UPDATE users SET banned = ? WHERE id = ?').run(req.body.banned ? 1 : 0, u.id);
  res.json(adminUser(userById.get(u.id)));
});

adminRoutes.post('/users/:id/role', (req, res) => {
  const role = req.body.role === 'admin' ? 'admin' : 'user';
  const u = userById.get(req.params.id);
  if (!u) throw new HttpError(404, 'User not found');
  if (u.id === req.user.id && role !== 'admin') throw new HttpError(400, "You can't demote yourself");
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, u.id);
  res.json(adminUser(userById.get(u.id)));
});

adminRoutes.post('/users/:id/mute', (req, res) => {
  const minutes = Math.max(0, Math.min(60 * 24 * 30, Number(req.body.minutes) || 0));
  const u = userById.get(req.params.id);
  if (!u) throw new HttpError(404, 'User not found');
  db.prepare('UPDATE users SET muted_until = ? WHERE id = ?').run(minutes ? Date.now() + minutes * 60000 : 0, u.id);
  res.json(adminUser(userById.get(u.id)));
});

adminRoutes.post('/users/:id/password', (req, res) => {
  const pw = String(req.body.password || '');
  if (pw.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  const r = db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(pw), req.params.id);
  if (!r.changes) throw new HttpError(404, 'User not found');
  res.json({ ok: true });
});

adminRoutes.delete('/users/:id', (req, res) => {
  if (Number(req.params.id) === req.user.id) throw new HttpError(400, "You can't delete yourself");
  const r = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (!r.changes) throw new HttpError(404, 'User not found');
  forgetUser(Number(req.params.id));
  res.json({ ok: true });
});

adminRoutes.post('/giveaway', (req, res) => {
  const amount = Number(req.body.amount);
  if (!(amount > 0 && amount <= 1e9)) throw new HttpError(400, 'Invalid amount');
  const reason = String(req.body.reason || 'Giveaway').slice(0, 200);
  const n = tx(() => {
    const ids = db.prepare('SELECT id FROM users WHERE banned = 0').all();
    const upd = db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?');
    for (const { id } of ids) {
      upd.run(toCents(amount), id);
      logTx.run(id, req.user.id, 'giveaway', toCents(amount), reason, Date.now());
    }
    return ids.length;
  });
  announce({ text: `${reason}: +${amount} coins for everyone`, kind: 'giveaway' });
  systemChat(`Giveaway — ${reason}: +${amount} coins dropped into every wallet.`);
  res.json({ users: n });
});

adminRoutes.get('/bets', (req, res) => {
  const where = [];
  const args = [];
  if (req.query.game) { where.push('b.game = ?'); args.push(String(req.query.game)); }
  if (req.query.user) { where.push('u.username LIKE ?'); args.push(`%${req.query.user}%`); }
  if (req.query.min) { where.push('b.amount >= ?'); args.push(toCents(req.query.min)); }
  const sql = `SELECT b.id, b.game, b.amount, b.multiplier, b.payout, b.created_at, b.nonce, u.username, u.id AS user_id FROM bets b JOIN users u ON u.id = b.user_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY b.id DESC LIMIT 200`;
  res.json(db.prepare(sql).all(...args).map((b) => ({ ...b, amount: fromCents(b.amount), payout: fromCents(b.payout) })));
});

adminRoutes.get('/transactions', (_req, res) => {
  const rows = db
    .prepare('SELECT t.*, u.username, a.username AS admin FROM transactions t JOIN users u ON u.id = t.user_id LEFT JOIN users a ON a.id = t.admin_id ORDER BY t.id DESC LIMIT 200')
    .all();
  res.json(rows.map((t) => ({ ...t, amount: fromCents(t.amount) })));
});

adminRoutes.get('/settings', (_req, res) => res.json(getSettings()));
adminRoutes.put('/settings', (req, res) => {
  const b = req.body || {};
  const patch = {};
  for (const k of ['startingBalance', 'dailyBonus', 'minBet', 'maxBet']) {
    if (b[k] !== undefined) {
      const n = Number(b[k]);
      if (!Number.isFinite(n) || n < 0) throw new HttpError(400, `Invalid ${k}`);
      patch[k] = n;
    }
  }
  if (patch.minBet !== undefined && patch.minBet < 0.01) throw new HttpError(400, 'minBet must be ≥ 0.01');
  if (b.announcement !== undefined) patch.announcement = String(b.announcement).slice(0, 300);
  if (Array.isArray(b.disabledGames)) patch.disabledGames = b.disabledGames.map(String).slice(0, 80);
  for (const k of ['chatEnabled', 'levelRewards', 'rakebackEnabled', 'reloadsEnabled', 'missionsEnabled', 'jackpotEnabled', 'raceEnabled', 'tipsEnabled', 'rainEnabled', 'autoRain', 'referralsEnabled']) {
    if (b[k] !== undefined) patch[k] = !!b[k];
  }
  for (const [k, lo, hi] of [['jackpotSeed', 0, 1e9], ['jackpotRate', 0, 0.05], ['jackpotOdds', 1000, 1e12], ['racePrize', 0, 1e9], ['rainAmount', 10, 1e9], ['rainEveryMin', 5, 10080], ['referralBonus', 0, 1e9]]) {
    if (b[k] === undefined) continue;
    const n = Number(b[k]);
    if (!Number.isFinite(n) || n < lo || n > hi) throw new HttpError(400, `Invalid ${k}`);
    patch[k] = n;
  }
  const s = setSettings(patch);
  if (patch.announcement !== undefined) announce({ text: s.announcement, kind: 'banner' });
  broadcast('config', {
    minBet: s.minBet, maxBet: s.maxBet, dailyBonus: s.dailyBonus, disabledGames: s.disabledGames, chatEnabled: s.chatEnabled,
    features: { rakeback: s.rakebackEnabled, reloads: s.reloadsEnabled, missions: s.missionsEnabled, jackpot: s.jackpotEnabled, race: s.raceEnabled, tips: s.tipsEnabled, rain: s.rainEnabled, referrals: s.referralsEnabled },
  });
  res.json(s);
});

// ---------------- promotions: promo codes, rain, jackpot
adminRoutes.get('/promo', (_req, res) => res.json(listPromos()));
adminRoutes.post('/promo', (req, res) => res.json(createPromo(req.body ?? {})));
adminRoutes.delete('/promo/:code', (req, res) => {
  deletePromo(req.params.code);
  res.json({ ok: true });
});
adminRoutes.post('/rain', (req, res) => res.json(startRain({ amountCoins: req.body.amount, by: 'House', seconds: Number(req.body.seconds) || 60 })));
adminRoutes.get('/jackpot', (_req, res) => res.json(jackpotSummary()));
adminRoutes.post('/jackpot', (req, res) => {
  const n = Number(req.body.amount);
  if (!Number.isFinite(n) || n < 0) throw new HttpError(400, 'Invalid amount');
  setJackpot(n);
  res.json(jackpotSummary());
});
