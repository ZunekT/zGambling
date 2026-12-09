import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { api } from '@/lib/api';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type Depth = 'shallows' | 'reef' | 'abyss';
type Fish = { id: string; name: string; rarity: string; m: number; size: number; p?: number };
type R = Settled & { depth: Depth; catch: Fish; bite: number };
const DEPTH_Y: Record<Depth, number> = { shallows: 150, reef: 300, abyss: 450 };
const RC: Record<string, string> = { junk: '#6b6d74', common: '#ece8df', uncommon: '#7fd6ff', rare: '#b9d6ff', epic: '#e6c27a', legendary: '#d4ff3a', mythic: '#ff4d2d' };

function Silhouette({ f, color }: { f: Fish; color: string }) {
  const s = 0.6 + f.size * 0.8;
  if (['boot', 'can', 'net', 'weeds', 'kelp', 'nothing'].includes(f.id))
    return f.id === 'boot' ? (
      <path d="M-20 -24 h18 v28 h22 q6 0 6 8 v6 h-46 z" fill={color} />
    ) : f.id === 'can' ? (
      <rect x="-12" y="-18" width="24" height="34" rx="3" fill="none" stroke={color} strokeWidth="3" />
    ) : f.id === 'nothing' ? (
      <circle r="4" fill={color} />
    ) : (
      <path d="M-24 20 C-16 -10 -4 10 0 -20 C4 10 16 -10 24 20" fill="none" stroke={color} strokeWidth="3" />
    );
  if (f.id === 'kraken' || f.id === 'squid')
    return (
      <g transform={`scale(${s})`}>
        <ellipse cx="0" cy="-20" rx="18" ry="26" fill={color} />
        {[-14, -7, 0, 7, 14].map((x, i) => <path key={i} d={`M${x} 0 q${x * 0.6} 30 ${x * 1.6} 46`} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />)}
        <circle cx="-6" cy="-22" r="3" fill="#08080a" /><circle cx="6" cy="-22" r="3" fill="#08080a" />
      </g>
    );
  return (
    <g transform={`scale(${s})`}>
      <path d="M-40 0 C-20 -22 22 -22 36 0 C22 22 -20 22 -40 0 z" fill={color} />
      <path d="M34 0 L56 -16 L52 0 L56 16 z" fill={color} />
      <circle cx="-22" cy="-5" r="3" fill="#08080a" />
      {f.id === 'sword' || f.id === 'marlin' ? <path d="M-40 -2 L-78 -6 L-40 4 z" fill={color} /> : null}
      {f.id === 'angler' ? <path d="M-30 -14 q-10 -30 -26 -24" fill="none" stroke={color} strokeWidth="2" /> : null}
    </g>
  );
}

export default function DeepCast() {
  const [amount, setAmount] = useBetAmount('deepcast', 1);
  const [depth, setDepth] = useState<Depth>('reef');
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const [table, setTable] = useState<Record<Depth, Fish[]> | null>(null);
  const [phase, setPhase] = useState<'idle' | 'sink' | 'bite' | 'reel' | 'done'>('idle');
  const g = useInstant<R>('deepcast', 'Deep Cast', '#7fd6ff');
  useEffect(() => {
    api('/games/deepcast/table', { silent: true }).then((t) => setTable(t.depths)).catch(() => {});
  }, []);
  const r = g.last;
  const play = (stakeMul = 1) =>
    g.play({ amount: Math.round(amount * stakeMul * 100) / 100, depth }, async (res) => {
      const t = ui === 'auto' ? 0.3 : 1;
      setPhase('sink');
      sfx.whoosh();
      await sleep(900 * t);
      setPhase('bite');
      await sleep(res.bite * 1000 * t);
      sfx.tick();
      setPhase('reel');
      await sleep(900 * t);
      setPhase('done');
      sfx.reveal();
    });
  const auto = useAutoBet(play);
  const y = phase === 'idle' ? 70 : DEPTH_Y[r?.depth ?? depth];
  const color = r ? RC[r.catch.rarity] : '#ece8df';
  return (
    <GameShell
      id="deepcast"
      info={<p>Pick a depth and cast. The shallows are full of small, steady catches; the reef has more variety; the abyss is mostly empty water — but something enormous lives down there. Every depth returns 99%.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={g.busy || auto.running} />
          <div>
            <Label index="02">Depth</Label>
            <Segmented value={depth} onChange={setDepth} disabled={g.busy || auto.running} options={[{ value: 'shallows', label: 'Shallows' }, { value: 'reef', label: 'Reef' }, { value: 'abyss', label: 'Abyss' }]} />
          </div>
          <div className="space-y-px">
            {(table?.[depth] ?? []).map((f) => (
              <div key={f.id} className={cn('flex items-center justify-between bg-ink-1 px-2 py-1.5 text-[12px]', phase === 'done' && r?.catch.id === f.id && 'bg-paper/10')}>
                <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: RC[f.rarity] }} />{f.name}</span>
                <span className="num">{f.m}× <span className="text-paper/35">{((f.p ?? 0) * 100).toFixed((f.p ?? 0) < 0.001 ? 3 : 1)}%</span></span>
              </div>
            ))}
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} disabled={g.busy} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={g.busy} label="Cast" data-cursor="CAST" />}
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative h-full min-h-[600px] overflow-hidden bg-[linear-gradient(180deg,#0f2a33_0%,#0b1d26_22%,#08131c_48%,#05090e_75%,#020305_100%)]">
        {(['shallows', 'reef', 'abyss'] as Depth[]).map((d) => (
          <div key={d} className={cn('label absolute left-4 transition-colors', depth === d ? 'text-acid' : 'text-paper/25')} style={{ top: DEPTH_Y[d] - 6 }}>
            — {d}
          </div>
        ))}
        {Array.from({ length: 18 }).map((_, i) => (
          <motion.span key={i} className="absolute h-1 w-1 rounded-full bg-paper/20" style={{ left: `${(i * 53) % 100}%`, top: `${20 + ((i * 37) % 80)}%` }} animate={{ y: [-10, -60], opacity: [0, 0.6, 0] }} transition={{ duration: 3 + (i % 5), repeat: Infinity, delay: i * 0.3 }} />
        ))}
        <svg viewBox="0 0 600 600" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMin slice">
          <path d="M0 36 Q150 26 300 36 T600 36" fill="none" stroke="#7fd6ff" strokeOpacity=".35" strokeWidth="2" />
          <motion.line x1="300" y1="0" x2="300" animate={{ y2: phase === 'reel' || phase === 'done' ? 120 : y }} transition={{ duration: phase === 'reel' ? 0.9 : 0.9, ease: 'easeInOut' }} stroke="#ece8df" strokeOpacity=".6" strokeWidth="1.5" />
          <motion.g animate={{ y: phase === 'reel' || phase === 'done' ? 120 : y, x: phase === 'bite' ? [0, -6, 6, -4, 4, 0] : 0 }} transition={phase === 'bite' ? { x: { duration: 0.4, repeat: Infinity } } : { duration: 0.9, ease: 'easeInOut' }}>
            <g transform="translate(300 0)">
              <path d="M0 0 v10 q0 8 -6 8" fill="none" stroke="#e6c27a" strokeWidth="2" />
              <circle cy="-4" r="5" fill="#ff4d2d" />
            </g>
          </motion.g>
          <AnimatePresence>
            {r && (phase === 'reel' || phase === 'done') && (
              <motion.g key={g.tape.length} initial={{ opacity: 0, y: DEPTH_Y[r.depth] }} animate={{ opacity: 1, y: 150 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
                <g transform="translate(300 0)">
                  <Silhouette f={r.catch} color={color} />
                </g>
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
        <AnimatePresence>
          {phase === 'done' && r && (
            <motion.div initial={{ y: 40, opacity: 0, rotate: -3 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ opacity: 0 }} className="absolute bottom-6 left-1/2 w-[280px] -translate-x-1/2 rounded-[6px] border-2 bg-ink-1/95 p-4 text-center" style={{ borderColor: color, boxShadow: `0 0 40px -10px ${color}` }}>
              <div className="label" style={{ color }}>{r.catch.rarity}</div>
              <div className="display mt-1 text-4xl">{r.catch.name}</div>
              <div className="num mt-1 text-2xl font-bold" style={{ color }}>{r.catch.m}× · {fmt(r.payout)}</div>
            </motion.div>
          )}
        </AnimatePresence>
        <ResultBand show={false} tone="win" title="" />
      </div>
    </GameShell>
  );
}
