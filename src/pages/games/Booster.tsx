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

type Tier = 'starter' | 'premium' | 'collector';
type Card = { index: number; rarity: string; m: number };
type R = Settled & { tier: Tier; cards: Card[] };
type Table = Record<Tier, { label: string; max: number; items: { rarity: string; m: number; p: number }[] }>;
const RC: Record<string, string> = { common: '#6b6d74', uncommon: '#ece8df', rare: '#7fd6ff', epic: '#b69cff', legendary: '#e6c27a', mythic: '#d4ff3a' };
const RANK = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

function CardFace({ c, i, open }: { c: Card; i: number; open: boolean }) {
  const col = RC[c.rarity];
  const holo = RANK.indexOf(c.rarity) >= 3;
  return (
    <motion.div
      initial={{ y: 120, rotate: 0, opacity: 0 }}
      animate={{ y: 0, rotate: (i - 2) * 6, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 20, delay: i * 0.08 }}
      className="relative h-[180px] w-[124px] sm:h-[210px] sm:w-[146px]"
      style={{ perspective: 900, marginLeft: i ? -28 : 0, zIndex: i }}
    >
      <motion.div className="absolute inset-0 preserve-3d" animate={{ rotateY: open ? 0 : 180 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        <div className="absolute inset-0 overflow-hidden rounded-[8px] border-2 bg-ink-2 backface-hidden" style={{ borderColor: col, boxShadow: holo ? `0 0 40px -6px ${col}` : undefined }}>
          {holo && <motion.div className="absolute inset-0 opacity-50 mix-blend-screen" style={{ background: `linear-gradient(115deg, transparent 20%, ${col}66 40%, #ffffff55 50%, ${col}66 60%, transparent 80%)`, backgroundSize: '250% 100%' }} animate={{ backgroundPosition: ['0% 0%', '100% 0%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }} />}
          <div className="relative flex h-full flex-col justify-between p-3">
            <div className="label text-[10px]" style={{ color: col }}>{c.rarity}</div>
            <div className="display text-center text-5xl" style={{ color: col }}>{c.m}×</div>
            <div className="flex gap-0.5">{RANK.map((r, k) => <span key={r} className="h-1 flex-1" style={{ background: k <= RANK.indexOf(c.rarity) ? col : 'rgba(236,232,223,.1)' }} />)}</div>
          </div>
        </div>
        <div className="absolute inset-0 grid place-items-center rounded-[8px] border-2 border-acid/40 bg-[conic-gradient(from_45deg,#101013,#1a1a1f,#101013)] [transform:rotateY(180deg)] backface-hidden">
          <span className="display text-5xl text-acid/60">Z</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Booster() {
  const [amount, setAmount] = useBetAmount('booster', 1);
  const [tier, setTier] = useState<Tier>('starter');
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const [table, setTable] = useState<Table | null>(null);
  const [phase, setPhase] = useState<'idle' | 'tear' | 'fan'>('idle');
  const [opened, setOpened] = useState(0);
  const [show, setShow] = useState(false);
  const g = useInstant<R>('booster', 'Booster');
  useEffect(() => {
    api<Table>('/games/booster/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const r = g.last;
  const sorted = r ? [...r.cards].sort((a, b) => a.index - b.index) : [];
  const play = (stakeMul = 1) =>
    g.play({ amount: Math.round(amount * stakeMul * 100) / 100, tier }, async () => {
      const t = ui === 'auto' ? 0.3 : 1;
      setShow(false);
      setOpened(0);
      setPhase('tear');
      sfx.whoosh();
      await sleep(650 * t);
      setPhase('fan');
      await sleep(500 * t);
      for (let i = 1; i <= 5; i++) {
        setOpened(i);
        sfx.reveal();
        await sleep(380 * t);
      }
      setShow(true);
    });
  const auto = useAutoBet(play);
  const sum = sorted.slice(0, opened).reduce((s, c) => s + c.m, 0);
  return (
    <GameShell
      id="booster"
      info={<p>Rip open a pack of five cards. Every card has a rarity and a multiplier, and your payout is the five multipliers added together. Starter packs are steady; collector packs are mostly filler with a tiny chance of a 100× mythic card.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={g.busy || auto.running} />
          <div>
            <Label index="02" right={table ? `max ${table[tier].max}×` : ''}>Pack</Label>
            <Segmented value={tier} onChange={setTier} disabled={g.busy || auto.running} options={[{ value: 'starter', label: 'Starter' }, { value: 'premium', label: 'Premium' }, { value: 'collector', label: 'Collector' }]} />
          </div>
          <div className="space-y-px">
            {(table?.[tier].items ?? []).map((it) => (
              <div key={it.rarity} className="flex items-center justify-between bg-ink-1 px-2 py-1.5 text-[12px]">
                <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: RC[it.rarity] }} />{it.rarity}</span>
                <span className="num">{it.m}× <span className="text-paper/35">{(it.p * 100).toFixed(it.p < 0.01 ? 2 : 1)}%</span></span>
              </div>
            ))}
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} disabled={g.busy} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={g.busy} label="Open pack" data-cursor="OPEN" />}
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-center gap-8 overflow-hidden p-6">
        <AnimatePresence mode="wait">
          {phase !== 'fan' ? (
            <motion.div key="pack" className="relative h-[260px] w-[180px]" exit={{ opacity: 0, scale: 0.8 }}>
              <motion.div className="absolute inset-x-0 top-0 h-[40px] rounded-t-[10px] bg-[linear-gradient(90deg,#d4ff3a,#7fd6ff,#e6c27a)]" animate={phase === 'tear' ? { y: -80, rotate: -14, opacity: 0 } : { y: 0 }} transition={{ duration: 0.5 }} />
              <div className="absolute inset-x-0 bottom-0 top-[40px] grid place-items-center rounded-b-[10px] border border-paper/20 bg-[linear-gradient(160deg,#1f1f26,#0c0c0f)]">
                <div className="text-center">
                  <div className="display text-5xl text-acid">Booster</div>
                  <div className="label text-paper/50">{table?.[tier].label ?? ''} · 5 cards</div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div key="fan" className="flex items-end justify-center pt-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {sorted.map((c, i) => <CardFace key={`${g.tape.length}-${i}`} c={c} i={i} open={opened > i} />)}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="display text-6xl text-acid">{phase === 'fan' ? `${(Math.round(sum * 100) / 100).toFixed(2)}×` : ' '}</div>
        <ResultBand show={show && !!r && ui === 'manual'} tone={r && r.multiplier >= 1 ? 'win' : 'lose'} title={r ? `${r.multiplier}×` : ''} sub={r ? `${fmt(r.payout)} coins` : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
