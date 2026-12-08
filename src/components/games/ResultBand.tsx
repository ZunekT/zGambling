import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

const TONE = { win: 'bg-acid', lose: 'bg-ember', push: 'bg-paper' } as const;

/**
 * Full-width result band that wipes across the stage (acid on win, ember on loss, paper on push),
 * then folds into a small tag at the top after a moment so the final board stays readable.
 */
export function ResultBand({ show, tone, title, sub, onClose, className }: { show: boolean; tone: 'win' | 'lose' | 'push'; title: React.ReactNode; sub?: React.ReactNode; onClose?: () => void; className?: string }) {
  const [mini, setMini] = useState(false);
  const tKey = typeof title === 'string' || typeof title === 'number' ? title : undefined;
  const sKey = typeof sub === 'string' || typeof sub === 'number' ? sub : undefined;
  useEffect(() => {
    setMini(false);
    if (!show) return;
    const t = setTimeout(() => setMini(true), 2300);
    return () => clearTimeout(t);
  }, [show, tKey, sKey]);
  return (
    <>
      <AnimatePresence>
        {show && !mini && (
          <motion.button
            onClick={() => setMini(true)}
            initial={{ clipPath: 'inset(50% 0 50% 0)' }}
            animate={{ clipPath: 'inset(0% 0 0% 0)' }}
            exit={{ clipPath: 'inset(50% 0 50% 0)' }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            className={cn('absolute inset-x-0 top-1/2 z-20 -translate-y-1/2 py-5 text-center text-ink-0', TONE[tone], className)}
          >
            <div className="display text-[clamp(3rem,7vw,6rem)]">{title}</div>
            {sub && <div className="label mt-1 opacity-70">{sub}</div>}
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {show && mini && (
          <motion.button
            onClick={onClose}
            initial={{ y: -16, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, delay: 0.25 }}
            className={cn('absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-baseline gap-3 whitespace-nowrap rounded-[3px] px-4 py-1.5 text-ink-0 shadow-[0_12px_30px_-12px_rgba(0,0,0,.8)]', TONE[tone])}
            title="Dismiss"
          >
            <span className="display text-2xl leading-none">{title}</span>
            {sub && <span className="label opacity-70">{sub}</span>}
          </motion.button>
        )}
      </AnimatePresence>
    </>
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
