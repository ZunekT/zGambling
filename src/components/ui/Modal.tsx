import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { Icon } from './Icons';

export function Modal({
  open, onClose, children, className, title, kicker,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  title?: React.ReactNode;
  kicker?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[120] grid place-items-center p-3 md:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { delay: 0.15 } }}>
          <motion.div className="absolute inset-0 bg-ink-0/80" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            initial={{ clipPath: 'inset(50% 0 50% 0)', y: 12 }}
            animate={{ clipPath: 'inset(0% 0 0% 0)', y: 0 }}
            exit={{ clipPath: 'inset(50% 0 50% 0)', y: 0 }}
            transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1] }}
            className={cn('relative w-full max-w-md overflow-hidden rounded-[4px] border border-paper/15 bg-ink-1 shadow-[0_60px_140px_-30px_#000]', className)}
          >
            <div className="flex items-start justify-between gap-4 border-b border-paper/10 px-5 py-4">
              <div>
                {kicker && <div className="label text-paper/45">{kicker}</div>}
                {title && <div className="display mt-1 text-[34px]">{title}</div>}
              </div>
              <button onClick={onClose} data-cursor="close" className="-mr-1 grid h-9 w-9 place-items-center rounded-[3px] text-paper/60 transition hover:bg-paper hover:text-ink-0">
                <Icon.close size={16} />
              </button>
            </div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.25 } }} className="p-5">
              {children}
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
