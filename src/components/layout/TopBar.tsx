import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { useStore, type User } from '@/lib/store';
import { useLive, useNow } from '@/lib/live';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { Coins } from '../ui/Coins';
import { Icon } from '../ui/Icons';
import { RollText } from '../ui/RollText';
import { Logo } from './Logo';
import { ChatToggle } from './ChatDrawer';
import { ORIGINALS } from '@/lib/games';
import { levelInfo, rewardFor } from '@/lib/levels';

const DAY = 86400000;
const NAV = [
  { to: '/', label: 'Lobby', i: '01', end: true },
  { to: '/games', label: 'Games', i: '02', match: ['/games', ...ORIGINALS.map((g) => g.path)] },
  { to: '/slots', label: 'Slots', i: '03' },
  { to: '/leaderboard', label: 'Ranking', i: '04' },
];

function LevelBadge() {
  const wagered = useStore((s) => s.user?.totalWagered ?? 0);
  const info = levelInfo(wagered);
  const [tip, setTip] = useState(false);
  return (
    <Link
      to="/profile"
      onMouseEnter={() => setTip(true)}
      onMouseLeave={() => setTip(false)}
      className="relative hidden h-9 items-center gap-2 rounded-[3px] border border-paper/10 bg-ink-0/60 pl-1 pr-2.5 transition hover:border-acid/60 md:flex"
      aria-label={`Level ${info.level}`}
    >
      <span className="relative grid h-7 w-7 place-items-center">
        <svg viewBox="0 0 28 28" className="absolute inset-0 -rotate-90">
          <circle cx="14" cy="14" r="12" fill="none" stroke="rgba(236,232,223,.12)" strokeWidth="2.2" />
          <motion.circle cx="14" cy="14" r="12" fill="none" stroke="#d4ff3a" strokeWidth="2.2" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" animate={{ strokeDashoffset: 1 - info.progress }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} />
        </svg>
        <span className="num text-[11px] font-bold">{info.level}</span>
      </span>
      <span className="label hidden whitespace-nowrap text-paper/60 2xl:block">{info.tier}</span>
      <AnimatePresence>
        {tip && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute right-0 top-full z-50 mt-2 w-60 rounded-[3px] border border-paper/15 bg-ink-1 p-3">
            <div className="flex items-baseline justify-between">
              <span className="display text-3xl">Level {info.level}</span>
              <span className="label text-acid">{info.tier}</span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-paper/10">
              <div className="h-full bg-acid" style={{ width: `${info.progress * 100}%` }} />
            </div>
            <div className="label mt-2 flex justify-between text-paper/45">
              <span>{info.xp.toLocaleString('en-US')} xp</span>
              <span>{info.nextXp.toLocaleString('en-US')} next</span>
            </div>
            <p className="label mt-2 text-paper/35">Every coin wagered is 1 xp. Level {info.level + 1} pays {rewardFor(info.level + 1)} coins.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </Link>
  );
}

function Bonus() {
  const user = useStore((s) => s.user)!;
  const setUser = useStore((s) => s.setUser);
  const now = useNow(1000);
  const left = user.lastBonusAt + DAY - now;
  const ready = left <= 0;
  const [busy, setBusy] = useState(false);
  const h = Math.floor(left / 3600000), m = Math.floor((left % 3600000) / 60000), s = Math.floor((left % 60000) / 1000);
  return (
    <button
      disabled={!ready || busy}
      data-cursor={ready ? 'CLAIM' : undefined}
      onClick={async (e) => {
        setBusy(true);
        try {
          const r = await api<{ user: User; amount: number }>('/bonus/daily', { body: {} });
          setUser(r.user);
          fx.coinsFrom(e.currentTarget, 40, 1.1);
          useScene.getState().flash('#e6c27a');
          sfx.coin();
          toast(`Daily bonus +${r.amount} coins`, { className: 'zg-toast' });
        } finally {
          setBusy(false);
        }
      }}
      className={cn(
        'group relative hidden h-9 items-center gap-2 overflow-hidden rounded-[3px] border px-3 md:flex',
        ready ? 'border-gold/60 text-gold' : 'border-paper/10 text-paper/40'
      )}
    >
      {ready && <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-gold/25 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />}
      <Icon.gift size={15} />
      <span className="label whitespace-nowrap">{ready ? 'Claim bonus' : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`}</span>
    </button>
  );
}

function UserMenu() {
  const user = useStore((s) => s.user)!;
  const logout = useStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-2 rounded-[3px] border border-paper/10 pl-1 pr-2.5 transition hover:border-paper/30">
        <span className="grid h-7 w-7 place-items-center rounded-[2px] bg-paper text-[13px] font-black uppercase text-ink-0">{user.username[0]}</span>
        <span className="label hidden max-w-28 truncate text-paper/80 xl:block">{user.username}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.35, ease: [0.76, 0, 0.24, 1] }}
            className="absolute right-0 top-full z-50 w-56 pt-2"
          >
            <div className="rounded-[3px] border border-paper/15 bg-ink-1 p-1">
              <div className="border-b border-paper/10 px-3 py-2.5">
                <div className="label text-paper/40">Signed in</div>
                <div className="mt-0.5 truncate font-semibold">{user.username}</div>
              </div>
              {[
                { to: '/profile', label: 'Profile & fairness', icon: <Icon.user size={15} /> },
                ...(user.role === 'admin' ? [{ to: '/admin', label: 'Admin panel', icon: <Icon.admin size={15} /> }] : []),
              ].map((l) => (
                <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="group flex items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-sm text-paper/80 transition hover:bg-paper hover:text-ink-0">
                  {l.icon}
                  <RollText text={l.label} />
                </Link>
              ))}
              <button onClick={logout} className="group flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-sm text-ember transition hover:bg-ember hover:text-ink-0">
                <Icon.logout size={15} />
                <RollText text="Log out" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TopBar({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const user = useStore((s) => s.user);
  const openAuth = useStore((s) => s.openAuth);
  const muted = useStore((s) => s.muted);
  const toggleMute = useStore((s) => s.toggleMute);
  const announcement = useStore((s) => s.config?.announcement);
  const online = useLive((s) => s.online);
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 20);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className="fixed inset-x-0 top-0 z-[60]">
      {announcement && (
        <div className="overflow-hidden border-b border-acid/30 bg-acid text-ink-0">
          <div className="flex w-max animate-marquee gap-12 whitespace-nowrap py-1">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="label font-semibold">✳ {announcement}</span>
            ))}
          </div>
        </div>
      )}
      <div className={cn('transition-[background-color,border-color,backdrop-filter] duration-500', scrolled || menuOpen ? 'border-b border-paper/10 bg-ink-0/75 backdrop-blur-xl' : 'border-b border-transparent')}>
        <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-4 px-4 md:h-16 md:px-8">
          <Logo />
          <nav className="ml-6 hidden items-center gap-1 lg:flex">
            {NAV.map((n) => {
              const active = n.match ? n.match.includes(pathname) : n.end ? pathname === n.to : pathname.startsWith(n.to);
              return (
                <NavLink key={n.to} to={n.to} onMouseEnter={sfx.hover} className="group relative flex items-center gap-1.5 px-3 py-2">
                  <span className={cn('label transition-colors', active ? 'text-acid' : 'text-paper/30')}>{n.i}</span>
                  <span className={cn('text-[13px] font-semibold uppercase tracking-[0.04em] transition-colors', active ? 'text-paper' : 'text-paper/60 group-hover:text-paper')}>
                    <RollText text={n.label} />
                  </span>
                  {active && <motion.span layoutId="nav-mark" className="absolute inset-x-3 -bottom-[1px] h-px bg-acid" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                </NavLink>
              );
            })}
          </nav>
          <div className="flex-1" />
          <div className="label hidden items-center gap-2 whitespace-nowrap text-paper/45 2xl:flex">
            <span className="h-1.5 w-1.5 animate-blink rounded-full bg-acid" />
            {online} online
          </div>
          <ChatToggle />
          {user ? (
            <>
              <LevelBadge />
              <div className="flex h-9 items-center gap-3 rounded-[3px] border border-paper/10 bg-ink-0/60 px-3">
                <span className="label hidden text-paper/35 sm:block">Bal</span>
                <Coins value={user.balance} className="text-[13px] font-semibold text-paper" />
              </div>
              <Bonus />
              <button onClick={toggleMute} className="hidden h-9 w-9 place-items-center rounded-[3px] border border-paper/10 text-paper/60 transition hover:text-paper md:grid" aria-label="Sound">
                {muted ? <Icon.mute size={16} /> : <Icon.sound size={16} />}
              </button>
              <UserMenu />
            </>
          ) : (
            <>
              <button onClick={() => openAuth('login')} className="group hidden h-9 items-center px-3 sm:flex">
                <span className="label font-semibold text-paper/70 group-hover:text-paper"><RollText text="Log in" /></span>
              </button>
              <button onClick={() => openAuth('register')} className="group relative flex h-9 items-center overflow-hidden rounded-[3px] bg-acid px-4 text-ink-0">
                <span className="absolute inset-0 translate-y-full bg-paper transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:translate-y-0" />
                <span className="label relative font-bold"><RollText text="Join · +1000" /></span>
              </button>
            </>
          )}
          <button onClick={onMenu} data-cursor={menuOpen ? 'CLOSE' : 'MENU'} className="group flex h-9 items-center gap-2.5 rounded-[3px] border border-paper/10 px-3 transition hover:border-paper/40" aria-label="Menu">
            <span className="label hidden text-paper/70 md:block">{menuOpen ? 'Close' : 'Menu'}</span>
            <span className="relative block h-3 w-5">
              <span className={cn('absolute left-0 h-px w-5 bg-paper transition-all duration-500', menuOpen ? 'top-1.5 rotate-45' : 'top-0.5')} />
              <span className={cn('absolute left-0 h-px bg-paper transition-all duration-500', menuOpen ? 'top-1.5 w-5 -rotate-45' : 'top-2.5 w-3 group-hover:w-5')} />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
