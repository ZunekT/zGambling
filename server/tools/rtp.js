// Monte-Carlo RTP estimate for every slot. Usage: node server/tools/rtp.js [spins] [slotId]
import crypto from 'node:crypto';
import { SLOT_CONFIGS } from '../slots/configs.js';
import { spinSlot } from '../slots/engine.js';
import { createRng } from '../fair.js';

const N = Number(process.argv[2] || 200000);
const only = process.argv[3];
const seed = crypto.randomBytes(16).toString('hex');
for (const cfg of SLOT_CONFIGS) {
  if (only && cfg.id !== only) continue;
  const saved = cfg.scale; cfg.scale = 1;
  const maxWin = cfg.maxWin; cfg.maxWin = 1e9;
  let sum = 0, hits = 0, fs = 0, sq = 0;
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const r = spinSlot(cfg, createRng(seed, 'sim', i));
    const m = r.base.win + (r.freeSpins ? r.freeSpins.reduce((s, x) => s + x.win, 0) : 0);
    sum += m; sq += m * m;
    if (m > 0) hits++;
    if (r.freeSpins) fs++;
  }
  cfg.scale = saved; cfg.maxWin = maxWin;
  const rtp = sum / N;
  const sd = Math.sqrt(sq / N - rtp * rtp);
  console.log(
    `${cfg.id.padEnd(18)} raw RTP ${(rtp * 100).toFixed(2)}%  ±${((1.96 * sd) / Math.sqrt(N) * 100).toFixed(2)}  hit ${(hits / N * 100).toFixed(1)}%  fs 1/${Math.round(N / Math.max(fs, 1))}  scale→0.965: ${(0.965 / rtp).toFixed(4)}  ${Date.now() - t0}ms`
  );
}
