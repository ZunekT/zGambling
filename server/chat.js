import { Router } from 'express';
import { db, getSettings } from './db.js';
import { requireAuth, requireAdmin, HttpError } from './auth.js';
import { broadcast, setChatSource } from './live.js';
import { levelFor } from './levels.js';
import { unlockEvent } from './rewards.js';
import { RANKS, rankIndexFor } from './vip.js';

const KEEP = 80;
const recent = db
  .prepare('SELECT * FROM chat WHERE deleted = 0 ORDER BY id DESC LIMIT ?')
  .all(KEEP)
  .reverse()
  .map(pub);
setChatSource(() => recent);

function pub(r) {
  return { id: r.id, user: r.username, role: r.role, level: r.level, rank: r.rank ?? null, kind: r.kind, text: r.text, time: r.created_at };
}

const insert = db.prepare('INSERT INTO chat(user_id, username, role, level, kind, text, created_at, rank) VALUES(?,?,?,?,?,?,?,?)');
function post(userId, username, role, level, kind, text, rank = null) {
  const now = Date.now();
  const r = insert.run(userId, username, role, level, kind, text, now, rank);
  const msg = { id: Number(r.lastInsertRowid), user: username, role, level, rank, kind, text, time: now };
  recent.push(msg);
  if (recent.length > KEEP) recent.shift();
  broadcast('chat', msg);
  return msg;
}

/** System line in chat (big wins, giveaways). */
export function systemChat(text) {
  if (!getSettings().chatEnabled) return;
  post(null, 'House', 'system', 0, 'system', text);
}

const lastPost = new Map();
export const chatRoutes = Router();

chatRoutes.get('/', (_req, res) => res.json(recent));

chatRoutes.post('/', requireAuth, (req, res) => {
  if (!getSettings().chatEnabled) throw new HttpError(403, 'Chat is closed right now');
  const u = req.user;
  if (u.muted_until > Date.now()) throw new HttpError(403, `You are muted for ${Math.ceil((u.muted_until - Date.now()) / 60000)} more min`);
  const text = String(req.body.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!text) throw new HttpError(400, 'Empty message');
  const last = lastPost.get(u.id) ?? 0;
  if (Date.now() - last < 2500 && u.role !== 'admin') throw new HttpError(429, 'Slow down a little');
  lastPost.set(u.id, Date.now());
  const msg = post(u.id, u.username, u.role, levelFor(u.total_wagered), 'msg', text, RANKS[rankIndexFor(u.total_wagered)].key);
  unlockEvent(u.id, 'chatter');
  res.json(msg);
});

chatRoutes.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE chat SET deleted = 1 WHERE id = ?').run(id);
  const i = recent.findIndex((m) => m.id === id);
  if (i >= 0) recent.splice(i, 1);
  broadcast('chat_delete', { id });
  res.json({ ok: true });
});

chatRoutes.post('/clear', requireAdmin, (_req, res) => {
  db.prepare('UPDATE chat SET deleted = 1').run();
  recent.length = 0;
  broadcast('chat_clear', {});
  res.json({ ok: true });
});
