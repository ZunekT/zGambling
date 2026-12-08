import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

/** Full-width result band that wipes across the stage (acid on win, ember on loss, paper on push). */
export function ResultBand({ show, tone, title, sub, onClose, className }: { show: boolean; tone: 'win' | 'lose' | 'push'; title: React.ReactNode; sub?: React.ReactNode; onClose?: () => void; className?: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.button
          onClick={onClose}
          initial={{ clipPath: 'inset(50% 0 50% 0)' }}
          animate={{ clipPath: 'inset(0% 0 0% 0)' }}
          exit={{ clipPath: 'inset(50% 0 50% 0)' }}
          transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
          className={cn('absolute inset-x-0 top-1/2 z-20 -translate-y-1/2 py-5 text-center text-ink-0', tone === 'win' ? 'bg-acid' : tone === 'lose' ? 'bg-ember' : 'bg-paper', className)}
        >
          <div className="display text-[clamp(3rem,7vw,6rem)]">{title}</div>
          {sub && <div className="label mt-1 opacity-70">{sub}</div>}
        </motion.button>
      )}
    </AnimatePresence>
  );
}

export function Tape({ items, className }: { items: { id: number | string; label: React.ReactNode; win: boolean }[]; className?: string }) {
  return (
    <div className={cn('flex flex-wrap justify-end gap-1.5', className)}>
      <AnimatePresence initial={false}>
        {items.map((h) => (
          <motion.span
            layout
            key={h.id}
            initial={{ opacity: 0, y: -14, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className={cn('num px-2 py-1 text-[11px] font-semibold', h.win ? 'bg-acid text-ink-0' : 'border border-paper/12 text-paper/45')}
          >
            {h.label}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
