// Server-sent events: live bet feed, online counter, chat, announcements, jackpot, rain and per-user pushes.
import { userIdFromToken } from './auth.js';

const clients = new Map(); // res -> userId | null
const recent = [];
let chatSource = () => [];
let initExtra = () => ({});

export const setChatSource = (fn) => (chatSource = fn);
export const setInitExtra = (fn) => (initExtra = fn);
export const onlineCount = () => clients.size;

export function liveHandler(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const userId = typeof req.query?.token === 'string' ? userIdFromToken(req.query.token) : null;
  res.write(`event: init\ndata: ${JSON.stringify({ bets: recent, online: clients.size + 1, chat: chatSource(), ...initExtra() })}\n\n`);
  clients.set(res, userId);
  broadcastOnline();
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    clients.delete(res);
    broadcastOnline();
  });
}

export function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients.keys()) c.write(msg);
}

/** Send an event only to the connections of one logged-in user. */
export function pushTo(userId, event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const [c, uid] of clients) if (uid === userId) c.write(msg);
}

let onlineTimer = null;
function broadcastOnline() {
  if (onlineTimer) return;
  onlineTimer = setTimeout(() => {
    onlineTimer = null;
    broadcast('online', { online: clients.size });
  }, 500);
}

export function pushBet(bet) {
  recent.unshift(bet);
  if (recent.length > 40) recent.pop();
  broadcast('bet', bet);
}

export const announce = (data) => broadcast('announcement', data);
