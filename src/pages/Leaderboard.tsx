import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { api } from '@/lib/api';
import { gameEmoji, gameLabel } from '@/lib/games';
import { fmt, fmtMult } from '@/lib/utils';
import { CoinIcon } from '@/components/ui/Coins';
import { TiltCard } from '@/components/ui/TiltCard';
import GradientText from '@/components/reactbits/GradientText/GradientText';

type Board = {
  rich: { username: string; balance: number }[];
  wins: { username: string; game: string; multiplier: number; payout: number; amount: number }[];
};
const medal = ['🥇', '🥈', '🥉'];
const podium = ['from-[#ffd34d] to-[#f59e0b]', 'from-[#e5e7eb] to-[#9ca3af]', 'from-[#fdba74] to-[#c2410c]'];

export default function Leaderboard() {
  const [b, setB] = useState<Board | null>(null);
  useEffect(() => {
    api<Board>('/leaderboard').then(setB);
  }, []);
  const top = b?.rich.slice(0, 3) ?? [];
  const order = [1, 0, 2];
  return (
    <div className="space-y-10">
      <div className="text-center">
        <GradientText className="font-display text-5xl font-black md:text-7xl" colors={['#ffd34d', '#ff2bd6', '#22d3ee', '#ffd34d']}>Leaderboard</GradientText>
        <p className="mt-2 text-white/50">The richest players and the wildest wins.</p>
      </div>
      <div className="mx-auto flex max-w-3xl items-end justify-center gap-3 md:gap-6">
        {order.map((idx, k) => {
          const p = top[idx];
          if (!p) return <div key={k} className="flex-1" />;
          const h = idx === 0 ? 'h-56' : idx === 1 ? 'h-44' : 'h-36';
          return (
            <motion.div key={p.username} className="flex-1" initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 * k, type: 'spring', stiffness: 120, damping: 14 }}>
              <div className="mb-3 text-center">
                <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: k * 0.3 }} className="text-5xl">{medal[idx]}</motion.div>
                <div className="mt-1 truncate font-display font-bold">{p.username}</div>
                <div className="flex items-center justify-center gap-1 font-mono text-sm text-neon-gold">{fmt(p.balance)} <CoinIcon className="h-4 w-4" /></div>
              </div>
              <TiltCard className={`${h} rounded-t-3xl`} max={8}>
                <div className={`absolute inset-0 rounded-t-3xl bg-gradient-to-b ${podium[idx]} opacity-90 shadow-[0_0_60px_-10px_#ffd34d]`} />
                <div className="absolute inset-0 grid place-items-center font-display text-6xl font-black text-black/30" style={{ transform: 'translateZ(30px)' }}>{idx + 1}</div>
              </TiltCard>
            </motion.div>
          );
        })}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass rounded-3xl p-5">
          <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">💰 Richest</h3>
          {b?.rich.map((r, i) => (
            <motion.div key={r.username} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 border-t border-white/[.04] py-2.5 first:border-0">
              <span className="w-7 text-center font-mono text-sm text-white/40">#{i + 1}</span>
              <span className="flex-1 font-semibold">{r.username}</span>
              <span className="flex items-center gap-1 font-mono font-bold text-neon-gold">{fmt(r.balance)} <CoinIcon className="h-4 w-4" /></span>
            </motion.div>
          ))}
        </div>
        <div className="glass rounded-3xl p-5">
          <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">🔥 Biggest wins</h3>
          {b?.wins.map((w, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 border-t border-white/[.04] py-2.5 first:border-0">
              <span className="text-xl">{gameEmoji(w.game)}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{w.username}</div>
                <div className="truncate text-xs text-white/40">{gameLabel(w.game)} · {fmtMult(w.multiplier)}</div>
              </div>
              <span className="font-mono font-bold text-win">+{fmt(w.payout)}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
