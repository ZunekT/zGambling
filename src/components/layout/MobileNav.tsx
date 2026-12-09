import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ORIGINALS } from '@/lib/games';
import { setChatOpen, useChat, useNow } from '@/lib/live';
import { claimable, useRewards } from '@/lib/rewards';
import { useStore } from '@/lib/store';
import { sfx } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Icon } from '../ui/Icons';

const GAME_PATHS = ['/games', ...ORIGINALS.map((g) => g.path)];
const ITEMS = [
  { to: '/', label: 'Lobby', icon: Icon.home, active: (p: string) => p === '/' },
  { to: '/games', label: 'Games', icon: Icon.grid, active: (p: string) => GAME_PATHS.includes(p) },
  { to: '/slots', label: 'Slots', icon: Icon.slots, active: (p: string) => p.startsWith('/slots') },
  { to: '/rewards', label: 'Rewards', icon: Icon.gift, active: (p: string) => p === '/rewards' || p === '/vip', dot: true },
];

/** Thumb-reach navigation for phones and small tablets; the desktop nav lives in the top bar. */
export function MobileNav() {
  const { pathname } = useLocation();
  const user = useStore((s) => s.user);
  const chatEnabled = useStore((s) => s.config?.chatEnabled ?? true);
  const { open, unread } = useChat();
  useNow(30000);
  const claims = useRewards((s) => claimable(s.data));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-paper/12 bg-ink-0/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" aria-label="Main">
      <div className="grid h-16 grid-cols-5">
        {ITEMS.map((it) => {
          const on = it.active(pathname);
          const I = it.icon;
          return (
            <NavLink key={it.to} to={it.to} onClick={() => sfx.click()} className="relative flex flex-col items-center justify-center gap-1">
              {on && <motion.span layoutId="mnav-bar" className="absolute inset-x-4 top-0 h-[2px] bg-acid" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className={cn('relative transition-colors', on ? 'text-acid' : 'text-paper/55')}>
                <I size={20} />
                {it.dot && user && claims > 0 && (
                  <span className="num absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[9px] font-bold text-ink-0">{claims}</span>
                )}
              </span>
              <span className={cn('label text-[9px] transition-colors', on ? 'text-paper' : 'text-paper/45')}>{it.label}</span>
            </NavLink>
          );
        })}
        <button
          disabled={!chatEnabled}
          onClick={() => {
            sfx.click();
            setChatOpen(!open);
          }}
          className="relative flex flex-col items-center justify-center gap-1 disabled:opacity-30"
          aria-label="Chat"
        >
          {open && <motion.span layoutId="mnav-bar" className="absolute inset-x-4 top-0 h-[2px] bg-acid" />}
          <span className={cn('relative', open ? 'text-acid' : 'text-paper/55')}>
            <Icon.chat size={20} />
            <AnimatePresence>
              {unread > 0 && !open && (
                <motion.span key={unread} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="num absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[9px] font-bold text-ink-0">
                  {unread > 9 ? '9+' : unread}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className={cn('label text-[9px]', open ? 'text-paper' : 'text-paper/45')}>Chat</span>
        </button>
      </div>
    </nav>
  );
}
