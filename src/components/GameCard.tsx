import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { TiltCard } from './ui/TiltCard';
import type { GameMeta } from '@/lib/games';
import type { SlotConfig } from '@/lib/slots';
import { modeLabel } from '@/lib/slots';
import { sfx } from '@/lib/sound';

export function GameCard({ g, i = 0 }: { g: GameMeta; i?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 40, rotateX: 30 }} whileInView={{ opacity: 1, y: 0, rotateX: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 120, damping: 16 }} style={{ transformPerspective: 800 }}>
      <Link to={g.path} onMouseEnter={sfx.hover} className="block">
        <TiltCard className="group aspect-[4/5] rounded-3xl">
          <div
            className="absolute inset-0 overflow-hidden rounded-3xl ring-1 ring-white/15"
            style={{ background: `radial-gradient(circle at 50% 30%, ${g.from}cc, ${g.to}aa 45%, #0a0717 100%)` }}
          >
            <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent_0_14px,rgba(255,255,255,.04)_14px_15px)]" />
            <div className="absolute -bottom-10 left-1/2 h-32 w-[120%] -translate-x-1/2 rounded-[100%] bg-black/50 blur-2xl" />
          </div>
          <div className="absolute inset-0 grid place-items-center" style={{ transform: 'translateZ(60px)' }}>
            <span className="text-7xl drop-shadow-[0_20px_25px_rgba(0,0,0,.5)] transition-transform duration-500 group-hover:scale-125 group-hover:-rotate-12 md:text-8xl">{g.emoji}</span>
          </div>
          {g.tag && (
            <span className="absolute left-3 top-3 rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest backdrop-blur" style={{ transform: 'translateZ(40px)' }}>{g.tag}</span>
          )}
          <div className="absolute inset-x-0 bottom-0 p-4" style={{ transform: 'translateZ(50px)' }}>
            <div className="font-display text-lg font-black leading-tight drop-shadow">{g.name}</div>
            <div className="mt-0.5 line-clamp-2 text-xs text-white/70">{g.desc}</div>
          </div>
        </TiltCard>
      </Link>
    </motion.div>
  );
}

export function SlotCard({ s, i = 0 }: { s: SlotConfig; i?: number }) {
  const icons = s.symbols.filter((x) => x.e && !x.scatter).slice(-3);
  return (
    <motion.div initial={{ opacity: 0, y: 40, rotateY: -25 }} whileInView={{ opacity: 1, y: 0, rotateY: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ delay: (i % 6) * 0.05, type: 'spring', stiffness: 120, damping: 16 }} style={{ transformPerspective: 800 }}>
      <Link to={`/slots/${s.id}`} onMouseEnter={sfx.hover} className="block">
        <TiltCard className="group aspect-[3/4] rounded-3xl">
          <div className="absolute inset-0 overflow-hidden rounded-3xl ring-1 ring-white/15" style={{ background: `linear-gradient(160deg, ${s.theme.from}, ${s.theme.to} 70%, #05030b)` }}>
            <div className="absolute inset-0 opacity-30 mix-blend-overlay" style={{ background: 'radial-gradient(circle at 30% 20%, #fff, transparent 40%)' }} />
            <div className="absolute inset-0 bg-[linear-gradient(to_top,#05030bee,transparent_55%)]" />
          </div>
          <div className="absolute inset-x-0 top-[18%] flex justify-center" style={{ transform: 'translateZ(70px)' }}>
            {icons.map((ic, k) => (
              <span
                key={ic.id}
                className="text-5xl drop-shadow-[0_12px_18px_rgba(0,0,0,.55)] transition-transform duration-500 md:text-6xl"
                style={{ transform: `translateY(${k === 1 ? -14 : 0}px) rotate(${(k - 1) * 14}deg) scale(${k === 1 ? 1.25 : 0.95})` }}
              >
                {ic.e}
              </span>
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 p-4" style={{ transform: 'translateZ(40px)' }}>
            <div className="mb-1.5 flex flex-wrap gap-1">
              <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur">{modeLabel(s)}</span>
              <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black" style={{ background: s.theme.accent }}>{s.volatility}</span>
            </div>
            <div className="font-display text-lg font-black leading-tight">{s.name}</div>
            <div className="mt-0.5 line-clamp-1 text-xs text-white/60">{s.tagline}</div>
          </div>
        </TiltCard>
      </Link>
    </motion.div>
  );
}
