import { AnimatePresence, motion } from 'motion/react';
import { useLive } from '@/lib/live';
import { gameEmoji, gameLabel } from '@/lib/games';
import { cn, fmt, fmtMult } from '@/lib/utils';
import { CoinIcon } from './ui/Coins';

export function LiveFeed({ limit = 12, className }: { limit?: number; className?: string }) {
  const bets = useLive((s) => s.bets).slice(0, limit);
  return (
    <div className={cn('glass overflow-hidden rounded-3xl', className)}>
      <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-widest">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon-red opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-neon-red" />
          </span>
          Live bets
        </h3>
        <span className="text-xs text-white/40">real-time</span>
      </div>
      <div className="grid grid-cols-[1.3fr_1fr_.9fr_1fr] gap-2 px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-white/30">
        <span>Game</span><span>Player</span><span className="text-right">Mult</span><span className="text-right">Payout</span>
      </div>
      <div className="relative">
        {bets.length === 0 && <div className="px-5 py-10 text-center text-sm text-white/40">No bets yet — be the first! 🎲</div>}
        <AnimatePresence initial={false}>
          {bets.map((b) => {
            const win = b.payout > b.amount;
            return (
              <motion.div
                layout
                key={b.id}
                initial={{ opacity: 0, height: 0, rotateX: -90 }}
                animate={{ opacity: 1, height: 'auto', rotateX: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                style={{ transformPerspective: 600, transformOrigin: 'top' }}
                className="grid grid-cols-[1.3fr_1fr_.9fr_1fr] items-center gap-2 border-t border-white/[.03] px-5 py-2.5 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2"><span>{gameEmoji(b.game)}</span><span className="truncate text-white/80">{gameLabel(b.game)}</span></span>
                <span className="truncate text-white/55">{b.user}</span>
                <span className={cn('text-right font-mono text-xs', win ? 'text-win' : 'text-white/40')}>{fmtMult(b.multiplier)}</span>
                <span className={cn('flex items-center justify-end gap-1 font-mono text-xs font-bold', win ? 'text-win' : 'text-white/40')}>
                  {win ? '+' : ''}{fmt(b.payout - b.amount)} <CoinIcon className="h-3.5 w-3.5 text-[7px]" />
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
