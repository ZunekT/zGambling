import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useNotes } from '@/lib/notifications';
import { cn, timeAgo } from '@/lib/utils';
import { sfx } from '@/lib/sound';

const KIND: Record<string, string> = { achievement: '#b69cff', mission: '#d4ff3a', rank: '#e6c27a', jackpot: '#e6c27a', race: '#7fd6ff', tip: '#d4ff3a', rain: '#7fd6ff', referral: '#b9d6ff' };

export function NotificationsBell() {
  const { items, unread, markRead } = useNotes();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    addEventListener('mousedown', close);
    return () => removeEventListener('mousedown', close);
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button
        onClick={() => {
          sfx.click();
          setOpen((o) => !o);
          if (!open) markRead();
        }}
        className={cn('relative grid h-9 w-9 place-items-center rounded-[3px] border transition', open ? 'border-acid bg-acid text-ink-0' : 'border-paper/10 text-paper/60 hover:text-paper')}
        aria-label="Notifications"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key={unread} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="num absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[9px] font-bold text-ink-0">
              {unread > 9 ? '9+' : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.35, ease: [0.76, 0, 0.24, 1] }} className="absolute right-0 top-full z-50 w-[340px] pt-2 max-sm:-right-24">
            <div className="max-h-[70vh] overflow-y-auto rounded-[3px] border border-paper/15 bg-ink-1" data-lenis-prevent>
              <div className="label sticky top-0 border-b border-paper/10 bg-ink-1 px-4 py-3 text-paper/45">Notifications</div>
              {items.length === 0 && <p className="label px-4 py-10 text-center text-paper/30">Nothing yet. Go win something.</p>}
              {items.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    if (n.link) nav(n.link.split('#')[0]);
                    setOpen(false);
                  }}
                  className="flex w-full gap-3 border-b border-paper/[.06] px-4 py-3 text-left transition-colors hover:bg-paper/[.04]"
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: KIND[n.kind] ?? '#ece8df', opacity: n.read ? 0.4 : 1 }} />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[13px] leading-snug', n.read ? 'text-paper/60' : 'font-semibold text-paper')}>{n.title}</span>
                    {n.body && <span className="block text-[12px] text-paper/45">{n.body}</span>}
                  </span>
                  <span className="label shrink-0 text-paper/30">{timeAgo(n.time)}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
