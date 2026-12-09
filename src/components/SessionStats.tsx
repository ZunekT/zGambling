import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { useSession } from '@/lib/session';
import { useStore } from '@/lib/store';
import { useNow } from '@/lib/live';
import { cn, fmt, fmtMult } from '@/lib/utils';
import { Icon } from './ui/Icons';

function Spark({ curve, w = 236, h = 64 }: { curve: number[]; w?: number; h?: number }) {
  const { path, area, zeroY, up } = useMemo(() => {
    const pts = [0, ...curve];
    const lo = Math.min(0, ...pts);
    const hi = Math.max(0, ...pts);
    const span = hi - lo || 1;
    const x = (i: number) => (i / Math.max(1, pts.length - 1)) * w;
    const y = (v: number) => h - 4 - ((v - lo) / span) * (h - 8);
    const line = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    return { path: line, area: `${line} L${w},${y(0)} L0,${y(0)} Z`, zeroY: y(0), up: pts[pts.length - 1] >= 0 };
  }, [curve, w, h]);
  const c = up ? '#d4ff3a' : '#ff4d2d';
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block">
      <defs>
        <linearGradient id="sess-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity=".28" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={w} y1={zeroY} y2={zeroY} stroke="rgba(236,232,223,.18)" strokeDasharray="3 3" />
      <path d={area} fill="url(#sess-fill)" />
      <path d={path} fill="none" stroke={c} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function duration(ms: number) {
  const m = Math.floor(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Floating session meter: net, wager, hit rate, best hit and a live profit curve for this visit. */
export function SessionStats() {
  const user = useStore((s) => s.user);
  const s = useSession();
  const now = useNow(30000);
  if (!user || s.bets === 0) return null;
  const net = s.paid - s.wagered;
  const up = net >= 0;
  return (
    <div className="fixed bottom-20 left-3 z-[45] lg:bottom-11 lg:left-4">
      <AnimatePresence initial={false} mode="wait">
        {s.open ? (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-[268px] origin-bottom-left overflow-hidden rounded-[4px] border border-paper/15 bg-ink-1/95 shadow-[0_24px_60px_-20px_#000] backdrop-blur-xl"
          >
            <div className="label flex items-center justify-between border-b border-paper/10 px-4 py-2.5 text-paper/45">
              <span className="flex items-center gap-1.5"><Icon.chart size={13} /> This session · {duration(now - s.startedAt)}</span>
              <button onClick={() => s.setOpen(false)} className="text-paper/45 hover:text-paper" aria-label="Collapse"><Icon.close size={12} /></button>
            </div>
            <div className="px-4 pt-3">
              <div className="label text-paper/40">Net</div>
              <div className={cn('num text-3xl font-semibold', up ? 'text-acid' : 'text-ember')}>
                {up ? '+' : '−'}
                <NumberFlow value={Math.abs(net)} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              </div>
            </div>
            <div className="px-4 pb-1 pt-2">
              <Spark curve={s.curve} />
            </div>
            <div className="grid grid-cols-3 gap-px border-t border-paper/10 bg-paper/10">
              {[
                { l: 'Bets', v: s.bets.toLocaleString('en-US') },
                { l: 'Wagered', v: fmt(s.wagered) },
                { l: 'Hit rate', v: `${Math.round((s.wins / s.bets) * 100)}%` },
                { l: 'Best hit', v: fmtMult(s.best) },
                { l: 'Best win', v: fmt(s.bestWin) },
                { l: 'Streak', v: s.streak > 0 ? `${s.streak}W` : `${-s.streak}L`, c: s.streak > 0 ? 'text-acid' : 'text-ember' },
              ].map((x) => (
                <div key={x.l} className="bg-ink-1 px-3 py-2">
                  <div className="label text-[9px] text-paper/35">{x.l}</div>
                  <div className={cn('num truncate text-[13px] font-semibold', x.c)}>{x.v}</div>
                </div>
              ))}
            </div>
            <button onClick={s.reset} className="label flex w-full items-center justify-center gap-1.5 border-t border-paper/10 py-2 text-paper/45 transition hover:bg-paper hover:text-ink-0">
              <Icon.repeat size={12} /> Start a new session
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="pill"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={() => s.setOpen(true)}
            className="flex h-9 items-center gap-2 rounded-full border border-paper/15 bg-ink-1/90 pl-3 pr-3.5 shadow-[0_12px_30px_-12px_#000] backdrop-blur-xl transition hover:border-paper/40"
            title="Session stats"
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', up ? 'bg-acid' : 'bg-ember')} />
            <span className="label text-paper/45">Session</span>
            <span className={cn('num text-[12px] font-semibold', up ? 'text-acid' : 'text-ember')}>{up ? '+' : '−'}{fmt(Math.abs(net))}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
