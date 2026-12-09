import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { useStore } from '@/lib/store';
import { useRanks, pct, type Rank } from '@/lib/vip';
import { cn, fmt } from '@/lib/utils';
import { RankEmblem } from '@/components/vip/RankEmblem';
import { StretchText } from '@/components/home/StretchText';
import { SectionHead } from '@/components/ui/SectionHead';
import { Button } from '@/components/ui/Button';
import { Footer } from '@/components/layout/Footer';

const PERKS: { key: keyof Rank; label: string; fmt: (v: number) => string; hint: string }[] = [
  { key: 'rakeback', label: 'Rakeback', fmt: (v) => pct(v, 1), hint: 'of the house edge on every bet, claim any time' },
  { key: 'daily', label: 'Daily bonus', fmt: (v) => `×${v}`, hint: 'multiplier on the daily bonus' },
  { key: 'weekly', label: 'Weekly bonus', fmt: (v) => (v ? pct(v, 2) : '—'), hint: "of the last 7 days' wager" },
  { key: 'monthly', label: 'Monthly bonus', fmt: (v) => (v ? pct(v, 2) : '—'), hint: "of the last 30 days' wager" },
  { key: 'cashback', label: 'Weekly cashback', fmt: (v) => (v ? pct(v, 0) : '—'), hint: "of a losing week's net loss" },
  { key: 'wheel', label: 'Daily wheel', fmt: (v) => `×${v}`, hint: 'multiplier on every wheel prize' },
  { key: 'reward', label: 'Rank-up reward', fmt: (v) => (v ? fmt(v, 0) : '—'), hint: 'coins, once, when you reach the rank' },
];

function Rays({ color }: { color: string }) {
  return (
    <motion.svg viewBox="-100 -100 200 200" className="absolute inset-0 h-full w-full" animate={{ rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}>
      {Array.from({ length: 24 }).map((_, i) => (
        <path key={i} d="M0 0 L-6 -100 L6 -100 Z" fill={color} opacity={i % 2 ? 0.05 : 0.11} transform={`rotate(${i * 15})`} />
      ))}
    </motion.svg>
  );
}

function LadderCard({ r, state, i }: { r: Rank; state: 'past' | 'current' | 'locked'; i: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ delay: (i % 6) * 0.05, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'relative flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-[4px] border bg-ink-1/90',
        state === 'current' ? 'border-acid shadow-[0_0_60px_-20px_#d4ff3a]' : 'border-paper/12',
        state === 'locked' && 'opacity-60',
      )}
    >
      <div className="relative grid h-40 place-items-center overflow-hidden border-b border-paper/10" style={{ background: `radial-gradient(70% 70% at 50% 60%, ${r.color}26, transparent 70%)` }}>
        <RankEmblem rank={r.key} color={r.color} size={96} glow={state !== 'locked'} shine={state === 'current'} />
        {state === 'current' && <span className="label absolute left-3 top-3 rounded-[2px] bg-acid px-1.5 py-0.5 font-bold text-ink-0">You are here</span>}
        {state === 'locked' && <span className="label absolute left-3 top-3 text-paper/40">Locked</span>}
        <span className="label absolute right-3 top-3 text-paper/40">{String(r.index).padStart(2, '0')}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="display text-4xl leading-none" style={{ color: r.color }}>{r.name}</div>
          <div className="label mt-1 text-paper/45">{r.min ? `from ${fmt(r.min, 0)} wagered` : 'where everyone starts'}</div>
        </div>
        <div className="space-y-1 border-t border-paper/10 pt-3 text-[13px]">
          {PERKS.slice(0, 6).map((p) => (
            <div key={p.key} className="flex justify-between">
              <span className="text-paper/55">{p.label}</span>
              <span className="num">{p.fmt(r[p.key] as number)}</span>
            </div>
          ))}
        </div>
        {r.reward > 0 && (
          <div className="mt-auto flex items-center justify-between rounded-[3px] bg-paper/[.06] px-3 py-2">
            <span className="label text-paper/50">Rank-up drop</span>
            <span className="num font-semibold text-gold">+{fmt(r.reward, 0)}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function Vip() {
  const ranks = useRanks();
  const user = useStore((s) => s.user);
  const openAuth = useStore((s) => s.openAuth);
  const strip = useRef<HTMLDivElement>(null);
  const idx = user?.rank?.index ?? 0;
  const cur = ranks?.[idx];
  const next = ranks?.[idx + 1];
  const wagered = user?.totalWagered ?? 0;
  const progress = user?.rank?.progress ?? 0;
  const color = cur?.color ?? '#8d8f96';
  return (
    <div>
      <section className="relative mx-auto max-w-[1680px] px-4 pt-8 md:px-8">
        <div className="label flex justify-between text-paper/40">
          <span>(05) VIP club</span>
          <span>{ranks?.length ?? 11} ranks · earned by lifetime wager · never decays</span>
        </div>
        <div className="mt-6 grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="text-[clamp(4rem,12vw,11.5rem)] leading-[0.82]">
              <StretchText text="Wager once." delay={0.25} />
              <br />
              <span className="serif pr-3 text-[0.78em] text-acid">earn</span>
              <StretchText text="forever." delay={0.5} />
            </h1>
            <p className="serif mt-6 max-w-xl text-2xl leading-tight text-paper/70">
              Every coin you bet on any of the eighty games moves you up eleven ranks — from Bronze to Obsidian. Each one pays more rakeback, bigger reloads, a richer daily wheel and a one-off coin drop the moment you reach it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <Link to="/rewards"><Button size="lg" magnetic label="Open your rewards →" data-cursor="GO" /></Link>
              ) : (
                <Button size="lg" magnetic label="Join and start climbing →" onClick={() => openAuth('register')} />
              )}
              <Link to="/games"><Button size="lg" variant="line" label="Browse the floor" /></Link>
            </div>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-[460px] lg:col-span-5">
            {/* clipped to a disc so the spinning square never pokes past the column */}
            <div className="absolute inset-0 overflow-hidden rounded-full">
              <Rays color={color} />
            </div>
            <div className="absolute inset-[14%] rounded-full" style={{ background: `radial-gradient(circle, ${color}33, transparent 65%)` }} />
            <motion.div className="absolute inset-0 grid place-items-center" initial={{ scale: 0.6, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.3 }}>
              <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
                <RankEmblem rank={cur?.key ?? 'unranked'} color={color} size={260} glow shine />
              </motion.div>
            </motion.div>
            <div className="absolute inset-x-0 bottom-0 text-center">
              <div className="label text-paper/45">{user ? 'Your rank' : 'Everyone starts here'}</div>
              <div className="display text-6xl" style={{ color }}>{cur?.name ?? 'Unranked'}</div>
            </div>
          </div>
        </div>

        <div className="mt-12 rounded-[4px] border border-paper/12 bg-ink-1/80 p-5 md:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="label text-paper/45">Lifetime wager</div>
              <div className="num text-4xl font-semibold"><NumberFlow value={wagered} format={{ maximumFractionDigits: 0 }} /></div>
            </div>
            <div className="text-right">
              <div className="label text-paper/45">{next ? `Next · ${next.name}` : 'Top rank reached'}</div>
              <div className="num text-2xl" style={{ color: next?.color }}>{next ? `${fmt(Math.max(0, next.min - wagered), 0)} to go` : '—'}</div>
            </div>
          </div>
          <div className="relative mt-5 h-4 overflow-hidden rounded-[2px] bg-paper/10">
            <motion.div className="absolute inset-y-0 left-0" style={{ background: `linear-gradient(90deg, ${color}, ${next?.color ?? color})` }} initial={{ width: 0 }} animate={{ width: `${progress * 100}%` }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.4 }} />
            <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_11px,rgba(8,8,10,.4)_11px_12px)]" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-px bg-paper/10 sm:grid-cols-3 lg:grid-cols-6">
            {PERKS.slice(0, 6).map((p) => (
              <div key={p.key} className="bg-ink-1 p-3">
                <div className="label text-paper/40">{p.label}</div>
                <div className="display mt-1 text-3xl">{cur ? p.fmt(cur[p.key] as number) : '—'}</div>
                {next && (next[p.key] as number) > ((cur?.[p.key] as number) ?? 0) && <div className="label mt-1 text-acid/80">→ {p.fmt(next[p.key] as number)}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-28">
        <div className="mx-auto max-w-[1680px] px-4 md:px-8">
          <SectionHead index="01" title="The ladder" aside="Eleven ranks. Drag sideways — the rank you hold glows." />
        </div>
        <div ref={strip} className="mt-8 flex snap-x gap-3 overflow-x-auto px-4 pb-6 [scrollbar-width:none] md:px-8" data-lenis-prevent>
          {(ranks ?? []).map((r, i) => (
            <LadderCard key={r.key} r={r} i={i} state={r.index < idx ? 'past' : r.index === idx ? 'current' : 'locked'} />
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-[1680px] px-4 md:px-8">
        <SectionHead index="02" title="Every perk, every rank" aside="The full table, side by side." />
        <div className="mt-8 overflow-x-auto rounded-[4px] border border-paper/12" data-lenis-prevent>
          <table className="w-full min-w-[1100px] text-[13px]">
            <thead>
              <tr className="border-b border-paper/10 bg-ink-1">
                <th className="label sticky left-0 z-10 bg-ink-1 px-4 py-3 text-left font-medium text-paper/40">Perk</th>
                {(ranks ?? []).map((r) => (
                  <th key={r.key} className={cn('px-3 py-3 text-center', r.index === idx && 'bg-acid/10')}>
                    <div className="flex flex-col items-center gap-1">
                      <RankEmblem rank={r.key} color={r.color} size={28} />
                      <span className="label whitespace-nowrap" style={{ color: r.color }}>{r.name}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-paper/[.06]">
                <td className="sticky left-0 bg-ink-0 px-4 py-2.5 text-paper/60">Wager needed</td>
                {(ranks ?? []).map((r) => <td key={r.key} className={cn('num px-3 text-center', r.index === idx && 'bg-acid/[.06]')}>{r.min ? fmt(r.min, 0) : '0'}</td>)}
              </tr>
              {PERKS.map((p) => (
                <tr key={p.key} className="border-b border-paper/[.06]">
                  <td className="sticky left-0 bg-ink-0 px-4 py-2.5">
                    <div className="text-paper/80">{p.label}</div>
                    <div className="label text-[9px] text-paper/35">{p.hint}</div>
                  </td>
                  {(ranks ?? []).map((r) => <td key={r.key} className={cn('num px-3 text-center', r.index === idx && 'bg-acid/[.06] text-acid')}>{p.fmt(r[p.key] as number)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-[1680px] px-4 md:px-8">
        <SectionHead index="03" title="How it works" aside="No points to convert, no expiry, no fine print." />
        <div className="mt-8 grid gap-px bg-paper/10 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['Every coin counts', 'Each coin you wager on any original or slot counts one-for-one towards your rank. Ranks never fall back.'],
            ['Rakeback, live', 'A share of the house edge on every bet drops into your rakeback balance as you play. Claim it whenever you like.'],
            ['Reloads that scale', 'Weekly and monthly bonuses grow with how much you played; cashback refunds part of a losing week.'],
            ['Rank-up drops', 'Reaching a rank releases a one-off coin drop — from 25 coins at Bronze to 100,000 at Obsidian.'],
          ].map(([t, d], i) => (
            <motion.div key={t} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className="bg-ink-0/90 p-6">
              <div className="label text-acid">0{i + 1}</div>
              <div className="display mt-3 text-4xl">{t}</div>
              <p className="serif mt-3 text-xl leading-snug text-paper/60">{d}</p>
            </motion.div>
          ))}
        </div>
      </section>
      <Footer />
    </div>
  );
}
