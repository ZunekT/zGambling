// Server-sent events: live bet feed, online counter, chat, announcements.
const clients = new Set();
const recent = [];
let chatSource = () => [];

export const setChatSource = (fn) => (chatSource = fn);

export function liveHandler(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: init\ndata: ${JSON.stringify({ bets: recent, online: clients.size + 1, chat: chatSource() })}\n\n`);
  clients.add(res);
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
  for (const c of clients) c.write(msg);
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
