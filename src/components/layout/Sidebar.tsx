import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { Home, Gem, Shield, User, Trophy } from 'lucide-react';
import { ORIGINALS } from '@/lib/games';
import { useStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { useLive } from '@/lib/live';

const item = 'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/60 transition-colors hover:text-white';

function Item({ to, icon, label, end }: { to: string; icon: React.ReactNode; label: string; end?: boolean }) {
  return (
    <NavLink to={to} end={end} onMouseEnter={sfx.hover} className={({ isActive }) => cn(item, isActive && 'text-white')}>
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active"
              className="absolute inset-0 -z-10 rounded-xl bg-[linear-gradient(90deg,#ff2bd633,#8b5cf622,transparent)] ring-1 ring-white/10"
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            />
          )}
          {isActive && <motion.span layoutId="nav-bar" className="absolute -left-3 top-2 bottom-2 w-1 rounded-full bg-neon-pink shadow-[0_0_12px_#ff2bd6]" />}
          <span className="grid w-6 place-items-center text-base transition-transform group-hover:scale-125 group-hover:-rotate-6">{icon}</span>
          <span className="truncate">{label}</span>
        </>
      )}
    </NavLink>
  );
}

export function Sidebar() {
  const user = useStore((s) => s.user);
  const online = useLive((s) => s.online);
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-ink-900/60 px-4 py-5 backdrop-blur-xl lg:flex">
      <NavLink to="/" className="mb-7 flex items-center gap-3 px-2">
        <motion.div
          whileHover={{ rotateY: 180 }}
          transition={{ duration: 0.6 }}
          className="grid h-10 w-10 place-items-center rounded-xl bg-[linear-gradient(135deg,#ff2bd6,#8b5cf6,#22d3ee)] font-display text-lg font-black shadow-[0_0_30px_-4px_#ff2bd6]"
          style={{ transformPerspective: 400 }}
        >
          z
        </motion.div>
        <div>
          <div className="font-display text-lg font-black leading-none tracking-tight">
            z<span className="text-gradient">Gambling</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/40">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-win opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-win" />
            </span>
            {online} online
          </div>
        </div>
      </NavLink>

      <nav className="-mr-2 flex-1 space-y-0.5 overflow-y-auto pr-2" data-lenis-prevent>
        <Item to="/" end icon={<Home size={18} />} label="Lobby" />
        <Item to="/slots" icon={<span>🎰</span>} label="Slots" />
        <Item to="/leaderboard" icon={<Trophy size={18} />} label="Leaderboard" />
        <div className="px-3 pb-2 pt-5 text-[11px] font-bold uppercase tracking-[.2em] text-white/30">Originals</div>
        {ORIGINALS.map((g) => (
          <Item key={g.id} to={g.path} icon={<span>{g.emoji}</span>} label={g.name} />
        ))}
        {user && (
          <>
            <div className="px-3 pb-2 pt-5 text-[11px] font-bold uppercase tracking-[.2em] text-white/30">Account</div>
            <Item to="/profile" icon={<User size={18} />} label="Profile & Fairness" />
            {user.role === 'admin' && <Item to="/admin" icon={<Shield size={18} />} label="Admin panel" />}
          </>
        )}
      </nav>

      <div className="mt-4 rounded-2xl bg-[linear-gradient(135deg,#ff2bd622,#22d3ee18)] p-4 ring-1 ring-white/10">
        <div className="flex items-center gap-2 text-sm font-semibold"><Gem size={16} className="text-neon-cyan" /> Play money only</div>
        <p className="mt-1 text-xs leading-relaxed text-white/45">Coins have no real-world value. Have fun, play responsibly.</p>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const user = useStore((s) => s.user);
  const links = [
    { to: '/', icon: <Home size={20} />, label: 'Lobby' },
    { to: '/slots', icon: <span className="text-lg">🎰</span>, label: 'Slots' },
    { to: '/mines', icon: <span className="text-lg">💣</span>, label: 'Mines' },
    { to: '/leaderboard', icon: <Trophy size={20} />, label: 'Top' },
    user?.role === 'admin' ? { to: '/admin', icon: <Shield size={20} />, label: 'Admin' } : { to: '/profile', icon: <User size={20} />, label: 'Me' },
  ];
  return (
    <nav className="glass-strong fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-2xl p-1.5 lg:hidden">
      {links.map((l) => (
        <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive }) => cn('flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold text-white/50', isActive && 'bg-white/10 text-white')}>
          {l.icon}
          {l.label}
        </NavLink>
      ))}
    </nav>
  );
}
