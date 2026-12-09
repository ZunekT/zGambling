import { AnimatePresence, motion } from 'motion/react';
import { useLive } from '@/lib/live';
import { gameLabel } from '@/lib/games';
import { cn, fmt, fmtMult } from '@/lib/utils';
import { GameIcon } from './ui/Icons';
import { openProfile } from './vip/ProfileModal';

const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour12: false });

/** Terminal-style live tape of every bet on the floor. */
export function LiveTable({ limit = 12, className, title = 'Live tape' }: { limit?: number; className?: string; title?: string }) {
  const bets = useLive((s) => s.bets).slice(0, limit);
  const online = useLive((s) => s.online);
  return (
    <div className={cn('panel rounded-[4px]', className)}>
      <div className="flex items-center justify-between border-b border-paper/10 px-4 py-3">
        <div className="label flex items-center gap-2 text-paper/70">
          <span className="h-1.5 w-1.5 animate-blink rounded-full bg-ember" /> {title}
        </div>
        <span className="label text-paper/35">{online} watching</span>
      </div>
      <div className="label grid grid-cols-[64px_1.3fr_1fr_.8fr_.7fr_.9fr] gap-2 border-b border-paper/[.06] px-4 py-2 text-paper/30 max-sm:grid-cols-[1.3fr_.7fr_.9fr]">
        <span className="max-sm:hidden">Time</span><span>Game</span><span className="max-sm:hidden">Player</span><span className="text-right max-sm:hidden">Stake</span><span className="text-right">Mult</span><span className="text-right">Net</span>
      </div>
      <div className="relative">
        {bets.length === 0 && <div className="label px-4 py-12 text-center text-paper/30">The tape is quiet. Place the first bet.</div>}
        <AnimatePresence initial={false}>
          {bets.map((b) => {
            const win = b.payout > b.amount;
            return (
              <motion.div
                layout="position"
                key={b.id}
                initial={{ opacity: 0, height: 0, backgroundColor: win ? 'rgba(212,255,58,.18)' : 'rgba(255,77,45,.12)' }}
                animate={{ opacity: 1, height: 'auto', backgroundColor: 'rgba(0,0,0,0)' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], backgroundColor: { duration: 1.6 } }}
                className="grid grid-cols-[64px_1.3fr_1fr_.8fr_.7fr_.9fr] items-center gap-2 overflow-hidden border-b border-paper/[.045] px-4 text-[12px] max-sm:grid-cols-[1.3fr_.7fr_.9fr]"
              >
                <span className="num py-2.5 text-[11px] text-paper/30 max-sm:hidden">{time(b.time)}</span>
                <span className="flex min-w-0 items-center gap-2 py-2.5 text-paper/80">
                  <GameIcon id={b.game} size={14} className="shrink-0 text-paper/45" />
                  <span className="truncate">{gameLabel(b.game)}</span>
                </span>
                <button onClick={() => openProfile(b.user)} className="truncate text-left text-paper/45 transition hover:text-acid max-sm:hidden">{b.user}</button>
                <span className="num text-right text-paper/50 max-sm:hidden">{fmt(b.amount)}</span>
                <span className={cn('num text-right', win ? 'text-acid' : 'text-paper/35')}>{fmtMult(b.multiplier)}</span>
                <span className={cn('num text-right font-semibold', win ? 'text-acid' : 'text-ember/80')}>{win ? '+' : ''}{fmt(b.payout - b.amount)}</span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
