import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { db, getSecret } from './db.js';
import { levelInfo } from './levels.js';
import { rankInfo } from './vip.js';

const SECRET = getSecret();

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(pw, salt, 64);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === test.length && crypto.timingSafeEqual(ref, test);
}

export const signToken = (user) => jwt.sign({ uid: user.id }, SECRET, { expiresIn: '30d' });

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const getUser = db.prepare('SELECT * FROM users WHERE id = ?');

/** User id from a token, or null (used by the live stream, which can't send headers). */
export function userIdFromToken(token) {
  try {
    const { uid } = jwt.verify(token, SECRET);
    return getUser.get(uid) ? uid : null;
  } catch {
    return null;
  }
}

export function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Not logged in'));
  try {
    const { uid } = jwt.verify(token, SECRET);
    const user = getUser.get(uid);
    if (!user) return next(new HttpError(401, 'Account no longer exists'));
    if (user.banned) return next(new HttpError(403, 'Your account is banned'));
    req.user = user;
    next();
  } catch {
    next(new HttpError(401, 'Session expired'));
  }
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (req.user.role !== 'admin') return next(new HttpError(403, 'Admins only'));
    next();
  });
}

export const publicUser = (u) => ({
  id: u.id,
  username: u.username,
  role: u.role,
  balance: u.balance / 100,
  createdAt: u.created_at,
  lastBonusAt: u.last_bonus_at,
  totalWagered: u.total_wagered / 100,
  totalWon: u.total_won / 100,
  betsCount: u.bets_count,
  mutedUntil: u.muted_until ?? 0,
  ...levelInfo(u.total_wagered),
  rank: rankInfo(u.total_wagered),
  rakeback: Math.floor(u.rakeback ?? 0) / 100,
  bio: u.bio ?? '',
});
