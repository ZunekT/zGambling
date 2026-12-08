import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { authRoutes } from './routes/auth.js';
import { userRoutes } from './routes/user.js';
import { slotRoutes } from './routes/slots.js';
import { adminRoutes } from './routes/admin.js';
import { originals } from './games/originals.js';
import { liveHandler } from './live.js';
import { chatRoutes } from './chat.js';
import { rewardRoutes } from './routes/rewards.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
// Number of reverse proxies in front (1 = Caddy/nginx). TRUST_PROXY=0 when the port faces the internet directly.
const trustProxy = process.env.TRUST_PROXY ?? '1';
app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === 'true' ? true : trustProxy === 'false' ? false : trustProxy);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: '50kb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/live', liveHandler);
app.use('/api/auth', authRoutes);
app.use('/api', userRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/games', originals);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api', rewardRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Serve the built frontend in production
const dist = path.join(__dirname, '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1y', index: false }));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error' : err.message });
});

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, () => console.log(`🎰 zGambling API on http://localhost:${PORT}`));
