import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { useStore } from '@/lib/store';
import { useJackpot, useLive, useNow } from '@/lib/live';
import { claimable, useRewards } from '@/lib/rewards';
import { useMyRank } from '@/lib/vip';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { Coins } from '../ui/Coins';
import { Icon } from '../ui/Icons';
import { RollText } from '../ui/RollText';
import { Logo } from './Logo';
import { ChatToggle } from './ChatDrawer';
import { ORIGINALS } from '@/lib/games';
import { levelInfo, rewardFor } from '@/lib/levels';
import { RankEmblem } from '../vip/RankEmblem';
import { NotificationsBell } from '../vip/NotificationsBell';

const NAV = [
  { to: '/', label: 'Lobby', i: '01', end: true },
  { to: '/games', label: 'Games', i: '02', match: ['/games', ...ORIGINALS.map((g) => g.path)] },
  { to: '/slots', label: 'Slots', i: '03' },
  { to: '/rewards', label: 'Rewards', i: '04', dot: true },
  { to: '/vip', label: 'VIP', i: '05' },
  { to: '/leaderboard', label: 'Ranking', i: '06' },
];

/** Number of rewards waiting to be claimed; re-evaluated every 30 s so timers that run out light the dot. */
function useClaimable() {
  useNow(30000);
  return useRewards((s) => claimable(s.data));
}

function RankBadge() {
  const wagered = useStore((s) => s.user?.totalWagered ?? 0);
  const rank = useMyRank();
  const info = levelInfo(wagered);
  const [tip, setTip] = useState(false);
  const color = rank?.color ?? '#d4ff3a';
  return (
    <Link
      to="/vip"
      onMouseEnter={() => setTip(true)}
      onMouseLeave={() => setTip(false)}
      className="relative hidden h-9 items-center gap-2 rounded-[3px] border border-paper/10 bg-ink-0/60 pl-1 pr-2.5 transition hover:border-paper/40 md:flex"
      aria-label={`${rank?.name ?? 'Unranked'} · level ${info.level}`}
    >
      <span className="relative grid h-7 w-7 place-items-center">
        <svg viewBox="0 0 28 28" className="absolute inset-0 -rotate-90">
          <circle cx="14" cy="14" r="12.5" fill="none" stroke="rgba(236,232,223,.1)" strokeWidth="1.6" />
          <motion.circle cx="14" cy="14" r="12.5" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" animate={{ strokeDashoffset: 1 - (rank?.progress ?? 0) }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} />
        </svg>
        {rank ? <RankEmblem rank={rank.key} color={color} size={19} /> : <span className="num text-[11px] font-bold">{info.level}</span>}
      </span>
      <span className="flex flex-col items-start leading-none">
        <span className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color }}>{rank?.name ?? 'Unranked'}</span>
        <span className="num mt-0.5 text-[10px] text-paper/45">LV {info.level}</span>
      </span>
      <AnimatePresence>
        {tip && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-[3px] border border-paper/15 bg-ink-1">
            <div className="relative flex items-center gap-3 border-b border-paper/10 p-3">
              <div className="absolute inset-0 opacity-25" style={{ background: `radial-gradient(circle at 12% 50%, ${color}, transparent 60%)` }} />
              {rank && <RankEmblem rank={rank.key} color={color} size={46} glow />}
              <div className="relative min-w-0 flex-1">
                <div className="label text-paper/40">VIP rank</div>
                <div className="display text-2xl leading-none" style={{ color }}>{rank?.name ?? 'Unranked'}</div>
              </div>
            </div>
            <div className="p-3">
              {rank?.next ? (
                <>
                  <div className="label flex justify-between text-paper/45">
                    <span>Next · <span style={{ color: rank.next.color }}>{rank.next.name}</span></span>
                    <span className="num">{Math.floor(rank.progress * 100)}%</span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-paper/10">
                    <div className="h-full" style={{ width: `${rank.progress * 100}%`, background: `linear-gradient(90deg, ${color}, ${rank.next.color})` }} />
                  </div>
                  <p className="label mt-2 text-paper/35">Wager {Math.max(0, rank.next.min - wagered).toLocaleString('en-US', { maximumFractionDigits: 0 })} more coins to rank up.</p>
                </>
              ) : (
                <p className="label text-paper/45">Top of the ladder. Nothing left to climb.</p>
              )}
              <div className="mt-3 flex items-baseline justify-between border-t border-paper/10 pt-3">
                <span className="label text-paper/40">Level</span>
                <span className="num text-sm font-semibold">{info.level} <span className="text-paper/35">· {info.tier}</span></span>
              </div>
              <div className="mt-1.5 h-0.5 overflow-hidden rounded-full bg-paper/10">
                <div className="h-full bg-acid" style={{ width: `${info.progress * 100}%` }} />
              </div>
              <p className="label mt-2 text-paper/35">1 coin wagered = 1 xp. Level {info.level + 1} pays {rewardFor(info.level + 1)} coins.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Link>
  );
}

function JackpotPill() {
  const amount = useJackpot((s) => s.amount);
  const on = useStore((s) => s.config?.features?.jackpot ?? true);
  if (!on || amount <= 0) return null;
  return (
    <Link to="/rewards" className="group relative hidden h-9 items-center gap-2 overflow-hidden rounded-[3px] border border-gold/30 bg-gold/[0.06] px-3 text-gold transition hover:border-gold/70 2xl:flex" title="Progressive jackpot: every bet has a shot at it">
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-gold/20 to-transparent animate-shine" />
      <span className="label text-gold/60">Jackpot</span>
      <NumberFlow value={amount} format={{ maximumFractionDigits: 0 }} className="num text-[13px] font-semibold" />
    </Link>
  );
}

/** Below the desktop nav the rewards hub needs its own way in. */
function RewardsButton() {
  const n = useClaimable();
  return (
    <Link to="/rewards" className={cn('relative grid h-9 w-9 place-items-center rounded-[3px] border transition lg:hidden', n ? 'border-gold/60 text-gold' : 'border-paper/10 text-paper/60 hover:text-paper')} aria-label="Rewards">
      <Icon.gift size={16} />
      {n > 0 && <span className="num absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[9px] font-bold text-ink-0">{n}</span>}
    </Link>
  );
}

function UserMenu() {
  const user = useStore((s) => s.user)!;
  const logout = useStore((s) => s.logout);
  const muted = useStore((s) => s.muted);
  const toggleMute = useStore((s) => s.toggleMute);
  const rank = useMyRank();
  const rakeback = useRewards((s) => s.data?.rakeback.available ?? user.rakeback ?? 0);
  const [open, setOpen] = useState(false);
  const color = rank?.color ?? '#ece8df';
  const links = [
    { to: '/profile', label: 'Profile & fairness', icon: <Icon.user size={15} /> },
    { to: '/rewards', label: 'Rewards hub', icon: <Icon.gift size={15} /> },
    { to: '/vip', label: 'VIP club', icon: <Icon.crown size={15} /> },
    { to: '/rewards#achievements', label: 'Achievements', icon: <Icon.trophy size={15} /> },
    { to: '/rewards#limits', label: 'Play limits', icon: <Icon.shield size={15} /> },
    ...(user.role === 'admin' ? [{ to: '/admin', label: 'Admin panel', icon: <Icon.admin size={15} /> }] : []),
  ];
  return (
    <div className="relative" onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-2 rounded-[3px] border border-paper/10 pl-1 pr-2.5 transition hover:border-paper/30" aria-label="Account">
        <span className="grid h-7 w-7 place-items-center rounded-[2px] text-[13px] font-black uppercase text-ink-0" style={{ background: color }}>{user.username[0]}</span>
        <span className="label hidden max-w-28 truncate text-paper/80 xl:block">{user.username}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.35, ease: [0.76, 0, 0.24, 1] }}
            className="absolute right-0 top-full z-50 w-64 pt-2"
          >
            <div className="rounded-[3px] border border-paper/15 bg-ink-1 p-1">
              <div className="flex items-center gap-3 border-b border-paper/10 px-3 py-3">
                {rank && <RankEmblem rank={rank.key} color={color} size={34} />}
                <div className="min-w-0">
                  <div className="truncate font-semibold">{user.username}</div>
                  <div className="label mt-0.5" style={{ color }}>{rank?.name ?? 'Unranked'}</div>
                </div>
              </div>
              {rakeback >= 0.01 && (
                <Link to="/rewards" onClick={() => setOpen(false)} className="mx-1 my-1 flex items-center justify-between rounded-[2px] border border-acid/30 bg-acid/[0.06] px-3 py-2 text-acid transition hover:bg-acid hover:text-ink-0">
                  <span className="label">Rakeback ready</span>
                  <span className="num text-[13px] font-semibold">{rakeback.toFixed(2)}</span>
                </Link>
              )}
              {links.map((l) => (
                <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="group flex items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-sm text-paper/80 transition hover:bg-paper hover:text-ink-0">
                  {l.icon}
                  <RollText text={l.label} />
                </Link>
              ))}
              <button onClick={toggleMute} className="group flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-sm text-paper/80 transition hover:bg-paper hover:text-ink-0">
                {muted ? <Icon.mute size={15} /> : <Icon.sound size={15} />}
                <RollText text={muted ? 'Sound off' : 'Sound on'} />
                <span className={cn('ml-auto h-3.5 w-6 rounded-full p-0.5 transition', muted ? 'bg-paper/15' : 'bg-acid')}>
                  <span className={cn('block h-2.5 w-2.5 rounded-full bg-ink-0 transition-transform', !muted && 'translate-x-2.5')} />
                </span>
              </button>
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
  const announcement = useStore((s) => s.config?.announcement);
  const online = useLive((s) => s.online);
  const { pathname } = useLocation();
  const dots = useClaimable();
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
        <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-2 px-3 sm:gap-3 md:h-16 md:px-6 2xl:gap-4 2xl:px-8">
          <Logo />
          <nav className="ml-2 hidden items-center lg:flex xl:ml-6">
            {NAV.map((n) => {
              const active = n.match ? n.match.includes(pathname) : n.end ? pathname === n.to : pathname.startsWith(n.to);
              const dot = n.dot && user && dots > 0;
              return (
                <NavLink key={n.to} to={n.to} onMouseEnter={sfx.hover} className="group relative flex items-center gap-1.5 px-2 py-2 xl:px-3">
                  <span className={cn('label hidden transition-colors 2xl:inline', active ? 'text-acid' : 'text-paper/30')}>{n.i}</span>
                  <span className={cn('text-[13px] font-semibold uppercase tracking-[0.04em] transition-colors', active ? 'text-paper' : 'text-paper/60 group-hover:text-paper', n.to === '/vip' && !active && 'text-gold/80 group-hover:text-gold')}>
                    <RollText text={n.label} />
                  </span>
                  {dot && (
                    <span className="relative -mt-3 grid h-2 w-2 place-items-center">
                      <span className="absolute h-2 w-2 animate-pulse-ring rounded-full bg-gold" />
                      <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                    </span>
                  )}
                  {active && <motion.span layoutId="nav-mark" className="absolute inset-x-2 -bottom-[1px] h-px bg-acid xl:inset-x-3" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                </NavLink>
              );
            })}
          </nav>
          <div className="flex-1" />
          <div className="label hidden items-center gap-2 whitespace-nowrap text-paper/45 2xl:flex">
            <span className="h-1.5 w-1.5 animate-blink rounded-full bg-acid" />
            {online} online
          </div>
          <JackpotPill />
          <ChatToggle />
          {user ? (
            <>
              <RankBadge />
              <div className="flex h-9 items-center gap-3 rounded-[3px] border border-paper/10 bg-ink-0/60 px-3">
                <span className="label hidden text-paper/35 2xl:block">Bal</span>
                <Coins value={user.balance} className="text-[13px] font-semibold text-paper" />
              </div>
              <RewardsButton />
              <NotificationsBell />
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
            <span className="label hidden text-paper/70 xl:block">{menuOpen ? 'Close' : 'Menu'}</span>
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
