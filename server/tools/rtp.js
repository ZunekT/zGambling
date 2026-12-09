// Monte-Carlo RTP estimate for every slot.
//   node server/tools/rtp.js [spins] [slotId]          raw RTP of a paid spin (scale 1, no cap) and the scale for 96.5%
//   node server/tools/rtp.js [rounds] [slotId] --buy   mean return of a bought feature (real scale and cap) and the
//                                                      buy cost (× stake) that makes the purchase return 96.5%
import crypto from 'node:crypto';
import { SLOT_CONFIGS } from '../slots/configs.js';
import { spinSlot } from '../slots/engine.js';
import { createRng } from '../fair.js';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const buyMode = process.argv.includes('--buy');
const N = Number(args[0] || (buyMode ? 40000 : 200000));
const only = args[1];
const seed = crypto.randomBytes(16).toString('hex');
const TARGET = 0.965;

for (const cfg of SLOT_CONFIGS) {
  if (only && cfg.id !== only) continue;
  const t0 = Date.now();
  if (buyMode) {
    if (!cfg.fs) continue;
    let sum = 0, sq = 0, max = 0;
    for (let i = 0; i < N; i++) {
      const m = spinSlot(cfg, createRng(seed, 'buy', i), { buy: true }).multiplier;
      sum += m; sq += m * m;
      if (m > max) max = m;
    }
    const mean = sum / N;
    const sd = Math.sqrt(sq / N - mean * mean);
    const ci = (1.96 * sd) / Math.sqrt(N);
    console.log(
      `${cfg.id.padEnd(18)} feature ${mean.toFixed(2)}× ±${ci.toFixed(2)} (${((ci / mean) * 100).toFixed(1)}%)  max ${max.toFixed(0)}×  buyCost→${(mean / TARGET).toFixed(1)}  now ${cfg.buyCost ?? '—'}${cfg.buyCost ? ` (${((mean / cfg.buyCost) * 100).toFixed(2)}%)` : ''}  ${Date.now() - t0}ms`
    );
    continue;
  }
  const saved = cfg.scale; cfg.scale = 1;
  const maxWin = cfg.maxWin; cfg.maxWin = 1e9;
  let sum = 0, hits = 0, fs = 0, sq = 0;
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
    `${cfg.id.padEnd(18)} raw RTP ${(rtp * 100).toFixed(2)}%  ±${((1.96 * sd) / Math.sqrt(N) * 100).toFixed(2)}  hit ${(hits / N * 100).toFixed(1)}%  fs 1/${Math.round(N / Math.max(fs, 1))}  scale→${TARGET}: ${(TARGET / rtp).toFixed(4)}  now ${saved} (${(rtp * saved * 100).toFixed(2)}%)  ${Date.now() - t0}ms`
  );
}
