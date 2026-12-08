import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { api } from '@/lib/api';
import { gameLabel } from '@/lib/games';
import { cn, fmt, fmtMult } from '@/lib/utils';
import { GameIcon } from '@/components/ui/Icons';
import { CoinIcon } from '@/components/ui/Coins';
import { StretchText } from '@/components/home/StretchText';
import { ObjectView } from '@/three/ObjectView';
import type { ModelKind } from '@/three/registry';

type Board = {
  rich: { username: string; balance: number }[];
  wins: { username: string; game: string; multiplier: number; payout: number; amount: number }[];
};

const PODIUM: { idx: number; h: string; model: ModelKind; label: string }[] = [
  { idx: 1, h: 'h-[300px]', model: 'chips', label: 'Silver' },
  { idx: 0, h: 'h-[380px]', model: 'z', label: 'Gold' },
  { idx: 2, h: 'h-[250px]', model: 'coinflip', label: 'Bronze' },
];

export default function Leaderboard() {
  const [b, setB] = useState<Board | null>(null);
  const [hover, setHover] = useState(-1);
  useEffect(() => {
    api<Board>('/leaderboard').then(setB);
  }, []);
  return (
    <div className="mx-auto max-w-[1500px] px-3 pt-6 md:px-8">
      <div className="label flex justify-between border-b border-paper/10 pb-3 text-paper/40">
        <span>(R) Ranking</span>
        <span>updated live</span>
      </div>
      <h1 className="mt-6 text-[clamp(4.5rem,14vw,13rem)] leading-none">
        <StretchText text="The board." delay={0.25} />
      </h1>

      <div className="mt-10 grid grid-cols-3 items-end gap-2 md:gap-4">
        {PODIUM.map(({ idx, h, model, label }, k) => {
          const p = b?.rich[idx];
          return (
            <motion.div key={idx} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + k * 0.12, duration: 0.9, ease: [0.16, 1, 0.3, 1] }} onMouseEnter={() => setHover(idx)} onMouseLeave={() => setHover(-1)}>
              <div className="relative h-40 md:h-56">
                <ObjectView kind={model} active={hover === idx} className="absolute inset-0" distance={idx === 0 ? 4.6 : 5.4} />
              </div>
              <div className={cn('relative flex flex-col justify-between border border-paper/12 p-3 md:p-5', h, idx === 0 ? 'bg-acid text-ink-0' : 'bg-ink-1/90')}>
                <div className="label flex justify-between opacity-60"><span>({label})</span><span>#{idx + 1}</span></div>
                <div>
                  <div className={cn('display text-[clamp(5rem,12vw,11rem)] leading-[0.8]', idx === 0 ? 'text-ink-0' : 'text-outline')}>{idx + 1}</div>
                  <div className="mt-3 truncate text-lg font-semibold md:text-2xl">{p?.username ?? '—'}</div>
                  <div className="num mt-1 flex items-center gap-1.5 text-sm">{p ? fmt(p.balance) : '0.00'} <CoinIcon /></div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="panel rounded-[4px]">
          <div className="label border-b border-paper/10 px-4 py-3 text-paper/60">Richest players</div>
          {b?.rich.map((r, i) => (
            <motion.div key={r.username} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.04 }} className="group flex items-center gap-4 border-b border-paper/[.05] px-4 py-3 transition-colors hover:bg-paper hover:text-ink-0">
              <span className="num w-8 text-[11px] opacity-40">{String(i + 1).padStart(2, '0')}</span>
              <span className="flex-1 font-medium">{r.username}</span>
              <span className="num flex items-center gap-1.5 font-semibold">{fmt(r.balance)} <CoinIcon /></span>
            </motion.div>
          ))}
        </div>
        <div className="panel rounded-[4px]">
          <div className="label border-b border-paper/10 px-4 py-3 text-paper/60">Biggest hits</div>
          {b?.wins.map((w, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.04 }} className="flex items-center gap-4 border-b border-paper/[.05] px-4 py-3">
              <GameIcon id={w.game} size={16} className="text-paper/50" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{w.username}</div>
                <div className="label truncate text-paper/35">{gameLabel(w.game)} · {fmtMult(w.multiplier)}</div>
              </div>
              <span className="num font-semibold text-acid">+{fmt(w.payout)}</span>
            </motion.div>
          ))}
          {!b?.wins.length && <p className="label py-12 text-center text-paper/30">No hits yet.</p>}
        </div>
      </div>
    </div>
  );
}
