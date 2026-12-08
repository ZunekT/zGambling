import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { db, getSettings } from '../db.js';
import { hashPassword, verifyPassword, signToken, publicUser, HttpError, requireAuth } from '../auth.js';
import { newSeed, newClientSeed } from '../fair.js';
import { toCents } from '../bank.js';
import { applyReferral } from '../rewards.js';

export const authRoutes = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false });

authRoutes.post('/register', limiter, (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) throw new HttpError(400, 'Username: 3-16 chars, letters, digits, _');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) throw new HttpError(409, 'Username taken');
  const isFirst = db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0;
  const s = getSettings();
  const r = db
    .prepare(
      'INSERT INTO users(username, pass_hash, role, balance, created_at, server_seed, client_seed) VALUES(?,?,?,?,?,?,?)'
    )
    .run(username, hashPassword(password), isFirst ? 'admin' : 'user', toCents(s.startingBalance), Date.now(), newSeed(), newClientSeed());
  const id = Number(r.lastInsertRowid);
  const referralBonus = req.body.ref ? applyReferral(id, req.body.ref) : 0;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  res.json({ token: signToken(user), user: publicUser(user), referralBonus });
});

authRoutes.post('/login', limiter, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(req.body.username || '').trim());
  if (!user || !verifyPassword(String(req.body.password || ''), user.pass_hash)) throw new HttpError(401, 'Wrong username or password');
  if (user.banned) throw new HttpError(403, 'Your account is banned');
  res.json({ token: signToken(user), user: publicUser(user) });
});

authRoutes.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

authRoutes.post('/password', requireAuth, (req, res) => {
  if (!verifyPassword(String(req.body.current || ''), req.user.pass_hash)) throw new HttpError(400, 'Current password is wrong');
  const next = String(req.body.next || '');
  if (next.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(next), req.user.id);
  res.json({ ok: true });
});
