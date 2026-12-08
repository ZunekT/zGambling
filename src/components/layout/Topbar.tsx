import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Gift, LogOut, Volume2, VolumeX, Shield, User as UserIcon, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, type User } from '@/lib/store';
import { useNow } from '@/lib/live';
import { api } from '@/lib/api';
import { Button } from '../ui/Button';
import { Coins } from '../ui/Coins';
import { burst } from '@/lib/fx';
import { sfx } from '@/lib/sound';
import { cn } from '@/lib/utils';

const DAY = 86400000;

function BonusButton() {
  const user = useStore((s) => s.user)!;
  const setUser = useStore((s) => s.setUser);
  const now = useNow(1000);
  const left = user.lastBonusAt + DAY - now;
  const ready = left <= 0;
  const [busy, setBusy] = useState(false);
  const h = Math.floor(left / 3600000), m = Math.floor((left % 3600000) / 60000), s = Math.floor((left % 60000) / 1000);
  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      disabled={!ready || busy}
      onClick={async (e) => {
        setBusy(true);
        try {
          const r = await api<{ user: User; amount: number }>('/bonus/daily', { body: {} });
          setUser(r.user);
          const rect = (e.target as HTMLElement).getBoundingClientRect();
          burst((rect.left + rect.width / 2) / innerWidth, rect.bottom / innerHeight, 0.8);
          sfx.coin();
          toast.success(`Daily bonus: +${r.amount} coins 🎁`);
        } finally {
          setBusy(false);
        }
      }}
      className={cn(
        'relative flex h-10 items-center gap-2 overflow-hidden rounded-xl px-3 text-sm font-bold ring-1 transition',
        ready ? 'bg-neon-gold/15 text-neon-gold ring-neon-gold/40 shadow-[0_0_24px_-6px_#ffd34d]' : 'bg-white/5 text-white/40 ring-white/10'
      )}
    >
      {ready && <span className="pointer-events-none absolute inset-0 shine" />}
      <Gift size={16} className={ready ? 'animate-bounce' : ''} />
      <span className="hidden font-mono sm:inline">{ready ? 'Claim bonus' : `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`}</span>
    </motion.button>
  );
}

function UserMenu() {
  const user = useStore((s) => s.user)!;
  const logout = useStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen((o) => !o)} className="flex h-10 items-center gap-2 rounded-xl bg-white/5 pl-1.5 pr-2.5 ring-1 ring-white/10 hover:bg-white/10">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[linear-gradient(135deg,#8b5cf6,#22d3ee)] text-xs font-black uppercase">{user.username[0]}</span>
        <span className="hidden max-w-24 truncate text-sm font-semibold md:inline">{user.username}</span>
        <ChevronDown size={14} className="text-white/50" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95, rotateX: -20 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            style={{ transformPerspective: 600, transformOrigin: 'top right' }}
            className="glass-strong absolute right-0 top-full z-50 mt-0 w-52 rounded-2xl p-1.5 pt-3"
          >
            <Link onClick={() => setOpen(false)} to="/profile" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-white/10"><UserIcon size={16} /> Profile & fairness</Link>
            {user.role === 'admin' && (
              <Link onClick={() => setOpen(false)} to="/admin" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-neon-gold hover:bg-white/10"><Shield size={16} /> Admin panel</Link>
            )}
            <button onClick={logout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-neon-red hover:bg-white/10"><LogOut size={16} /> Log out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Topbar() {
  const user = useStore((s) => s.user);
  const openAuth = useStore((s) => s.openAuth);
  const muted = useStore((s) => s.muted);
  const toggleMute = useStore((s) => s.toggleMute);
  const announcement = useStore((s) => s.config?.announcement);
  return (
    <header className="sticky top-0 z-30">
      {announcement && (
        <div className="overflow-hidden border-b border-neon-pink/20 bg-[linear-gradient(90deg,#ff2bd622,#8b5cf622,#22d3ee22)] py-1.5 text-xs font-semibold text-white/90">
          <div className="flex w-max animate-marquee gap-16 whitespace-nowrap">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i}>📣 {announcement}</span>
            ))}
          </div>
        </div>
      )}
      <div className="flex h-16 items-center gap-3 border-b border-white/5 bg-ink-950/60 px-4 backdrop-blur-xl md:px-6">
        <Link to="/" className="font-display text-lg font-black lg:hidden">
          z<span className="text-gradient">G</span>
        </Link>
        <div className="flex-1" />
        {user ? (
          <>
            <motion.div
              key={Math.floor(user.balance)}
              className="flex h-10 items-center rounded-xl bg-ink-950/80 px-3 ring-1 ring-neon-gold/30 shadow-[0_0_30px_-10px_#ffd34d]"
            >
              <Coins value={user.balance} className="text-base font-bold text-neon-gold" />
            </motion.div>
            <BonusButton />
            <button onClick={toggleMute} className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-white/60 ring-1 ring-white/10 hover:text-white">
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <UserMenu />
          </>
        ) : (
          <>
            <button onClick={toggleMute} className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-white/60 ring-1 ring-white/10 hover:text-white">
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <Button variant="ghost" size="sm" onClick={() => openAuth('login')}>Log in</Button>
            <Button size="sm" onClick={() => openAuth('register')}>Sign up</Button>
          </>
        )}
      </div>
    </header>
  );
}
