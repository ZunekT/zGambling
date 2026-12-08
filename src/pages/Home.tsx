import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Sparkles, ShieldCheck, Zap } from 'lucide-react';
import { ORIGINALS } from '@/lib/games';
import { useSlots } from '@/lib/slots';
import { useStore } from '@/lib/store';
import { api } from '@/lib/api';
import { GameCard, SlotCard } from '@/components/GameCard';
import { LiveFeed } from '@/components/LiveFeed';
import { Button } from '@/components/ui/Button';
import { CoinIcon } from '@/components/ui/Coins';
import { fmt, fmtMult } from '@/lib/utils';
import { gameEmoji, gameLabel } from '@/lib/games';
import SplitText from '@/components/reactbits/SplitText/SplitText';
import RotatingText from '@/components/reactbits/RotatingText/RotatingText';
import CountUp from '@/components/reactbits/CountUp/CountUp';
import Aurora from '@/components/reactbits/Aurora/Aurora';
import StarBorder from '@/components/reactbits/StarBorder/StarBorder';
import SpotlightCard from '@/components/reactbits/SpotlightCard/SpotlightCard';

const HeroScene = lazy(() => import('@/components/three/HeroScene'));

type Board = {
  rich: { username: string; balance: number }[];
  wins: { username: string; game: string; multiplier: number; payout: number }[];
  stats: { bets: number; wagered: number; best: number; users: number };
};

function SectionTitle({ kicker, title, to }: { kicker: string; title: string; to?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <div className="text-xs font-bold uppercase tracking-[.3em] text-neon-pink">{kicker}</div>
        <h2 className="mt-1 font-display text-2xl font-black md:text-3xl">{title}</h2>
      </div>
      {to && (
        <Link to={to} className="group flex items-center gap-1 text-sm font-semibold text-white/60 hover:text-white">
          View all <ArrowRight size={16} className="transition group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

export default function Home() {
  const user = useStore((s) => s.user);
  const openAuth = useStore((s) => s.openAuth);
  const slots = useSlots();
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    api<Board>('/leaderboard', { silent: true }).then(setBoard).catch(() => {});
  }, []);

  return (
    <div className="space-y-16">
      {/* HERO */}
      <section className="relative -mx-3 -mt-5 overflow-hidden md:-mx-6">
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <Aurora colorStops={['#ff2bd6', '#8b5cf6', '#22d3ee']} amplitude={1.1} blend={0.6} speed={0.6} dpr={1} />
        </div>
        <div className="relative grid min-h-[620px] items-center gap-6 px-5 py-12 md:px-10 lg:grid-cols-2">
          <div className="relative z-10">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15 backdrop-blur">
              <Sparkles size={14} className="text-neon-gold" /> 8 originals · 14 slots · provably fair
            </motion.div>
            <SplitText
              text="Play loud."
              tag="h1"
              className="font-display text-6xl font-black leading-[.95] tracking-tight md:text-8xl"
              effect="flip"
              splitType="chars"
              trigger="load"
              textAlign="left"
            />
            <SplitText
              text="Win louder."
              tag="h1"
              className="font-display text-6xl font-black leading-[.95] tracking-tight text-neon-pink md:text-8xl [text-shadow:0_0_40px_#ff2bd6aa]"
              effect="rise"
              splitType="chars"
              trigger="load"
              delay={40}
              textAlign="left"
            />
            <div className="mt-6 flex flex-wrap items-center gap-2 text-lg text-white/70 md:text-xl">
              The neon casino for
              <RotatingText
                texts={['Slots', 'Mines', 'Coinflip', 'Plinko', 'Diamonds', 'Crossing']}
                mainClassName="overflow-hidden rounded-lg bg-[linear-gradient(135deg,#ff2bd6,#8b5cf6)] px-3 py-0.5 font-display font-bold text-white"
                staggerDuration={0.02}
                rotationInterval={2000}
                effect="flip"
              />
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <Link to="/slots">
                  <StarBorder as="div" color="#22d3ee" duration={4} className="cursor-pointer" backgroundColor="#0a0717">
                    <span className="flex items-center gap-2 px-2 font-display font-bold">Start spinning <ArrowRight size={18} /></span>
                  </StarBorder>
                </Link>
              ) : (
                <Button size="xl" onClick={() => openAuth('register')}>
                  Claim free coins <ArrowRight size={20} />
                </Button>
              )}
              <Link to="/mines">
                <Button size="xl" variant="glass">💣 Play Mines</Button>
              </Link>
            </div>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              {[
                { label: 'Players', v: board?.stats.users ?? 0, d: 0 },
                { label: 'Bets placed', v: board?.stats.bets ?? 0, d: 0 },
                { label: 'Best multi', v: board?.stats.best ?? 0, d: 2, s: '×' },
              ].map((s) => (
                <div key={s.label} className="glass rounded-2xl p-3">
                  <div className="font-mono text-xl font-bold md:text-2xl">
                    <CountUp to={s.v} decimals={s.d} separator="," suffix={s.s} duration={1.6} trigger="load" />
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-white/40">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative h-[420px] lg:h-[600px]">
            <Suspense fallback={null}>
              <HeroScene />
            </Suspense>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          { icon: <ShieldCheck className="text-win" />, t: 'Provably fair', d: 'Every outcome is an HMAC of your seeds. Verify any bet.' },
          { icon: <Zap className="text-neon-gold" />, t: 'Instant results', d: 'Server-side engine, zero lag, buttery 60fps animations.' },
          { icon: <Sparkles className="text-neon-pink" />, t: 'Daily coins', d: 'Free bonus every 24h. Never run dry.' },
        ].map((f, i) => (
          <motion.div key={f.t} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>
            <SpotlightCard className="h-full !rounded-3xl !p-6 ring-1 ring-white/10" spotlightColor="rgba(255,43,214,.25)">
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10">{f.icon}</div>
              <div className="font-display text-lg font-bold">{f.t}</div>
              <p className="mt-1 text-sm text-white/55">{f.d}</p>
            </SpotlightCard>
          </motion.div>
        ))}
      </section>

      {/* ORIGINALS */}
      <section>
        <SectionTitle kicker="In-house" title="zGambling Originals" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {ORIGINALS.map((g, i) => (
            <GameCard key={g.id} g={g} i={i} />
          ))}
        </div>
      </section>

      {/* SLOTS */}
      <section>
        <SectionTitle kicker="Reels on fire" title="Slots" to="/slots" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {(slots ?? []).slice(0, 12).map((s, i) => (
            <SlotCard key={s.id} s={s} i={i} />
          ))}
        </div>
      </section>

      {/* LIVE + TOP */}
      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <LiveFeed limit={10} />
        <div className="glass rounded-3xl p-5">
          <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">🏆 Biggest wins</h3>
          <div className="space-y-2">
            {(board?.wins ?? []).slice(0, 8).map((w, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-3 rounded-2xl bg-white/[.03] p-2.5 ring-1 ring-white/5"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-lg">{gameEmoji(w.game)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{w.username}</div>
                  <div className="truncate text-xs text-white/40">{gameLabel(w.game)}</div>
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1 font-mono text-sm font-bold text-win">{fmt(w.payout)} <CoinIcon className="h-4 w-4" /></div>
                  <div className="font-mono text-xs text-white/40">{fmtMult(w.multiplier)}</div>
                </div>
              </motion.div>
            ))}
            {!board?.wins.length && <p className="py-8 text-center text-sm text-white/40">No wins yet. Make history.</p>}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 pt-8 text-center text-xs text-white/35">
        <div className="font-display text-base font-black text-white/70">z<span className="text-gradient">Gambling</span></div>
        <p className="mt-2">A play-money entertainment project. Coins have no monetary value and cannot be withdrawn. 18+ · Play responsibly.</p>
      </footer>
    </div>
  );
}
