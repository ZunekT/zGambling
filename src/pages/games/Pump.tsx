import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { api } from '@/lib/api';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Diff = 'easy' | 'medium' | 'hard' | 'expert';
type Table = Record<Diff, { s: number; max: number; multipliers: number[] }>;
type R = { active: boolean; amount: number; difficulty: Diff; pumps: number; max: number; multiplier: number; next: number | null; popped: boolean; payout?: number; balance?: number };

export default function Pump() {
  const [amount, setAmount] = useBetAmount('pump', 1);
  const [diff, setDiff] = useState<Diff>('medium');
  const [table, setTable] = useState<Table | null>(null);
  const [show, setShow] = useState(false);
  const [puff, setPuff] = useState(0);
  useEffect(() => {
    api('/games/pump/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const round = useRound<R>('pump', (r) => {
    setShow(true);
    if (r.popped) {
      sfx.explode();
      useScene.getState().flash('#ff4d2d');
      useScene.getState().warp();
    } else {
      sfx.win();
      if (r.multiplier >= 10) showBigWin(r.payout ?? 0, r.multiplier, 'Pump');
      else fx.coins(innerWidth * 0.4, innerHeight * 0.4, 30, 1.1);
    }
  });
  const { state, playing, busy } = round;
  const cfg = table?.[state?.difficulty ?? diff];
  const pumps = state?.pumps ?? 0;
  const max = cfg?.max ?? 25;
  const scale = 0.55 + (pumps / max) * 0.75;
  const popped = !!state && !state.active && state.popped;
  const pump = async () => {
    setPuff((p) => p + 1);
    sfx.hop();
    const r = await round.act('pump');
    if (r?.active) sfx.tick();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Space' && playing && !busy && !(e.target as HTMLElement).closest('input')) {
        e.preventDefault();
        pump();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <GameShell
      id="pump"
      info={<p>Every pump inflates the balloon and grows your multiplier — but any pump might be the one that pops it. Cash out before it bursts. Harder modes pop sooner and pay far more. Space to pump.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={cfg ? `${Math.round((1 - cfg.s) * 100)}% pop / pump` : ''}>Difficulty</Label>
            <Segmented size="sm" value={diff} onChange={setDiff} disabled={playing} options={(['easy', 'medium', 'hard', 'expert'] as Diff[]).map((d) => ({ value: d, label: d }))} />
          </div>
          <div>
            <Stat label="Pumps" value={`${pumps} / ${max}`} />
            <Stat label="Current" value={`${(state?.multiplier ?? 1).toFixed(2)}×`} tone="acid" />
            <Stat label="Next pump" value={state?.next ? `${state.next.toFixed(2)}×` : cfg ? `${cfg.multipliers[0]}×` : '—'} />
          </div>
          {playing ? (
            <div className="grid grid-cols-2 gap-2">
              <Button size="xl" onClick={pump} disabled={busy} label="Pump" data-cursor="PUMP" />
              <Button size="xl" variant="paper" onClick={() => round.act('cashout')} disabled={busy || !pumps} label="Cash" />
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); sfx.bet(); round.start({ amount, difficulty: diff }); }} loading={busy} label="New balloon" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] items-center justify-center overflow-hidden">
        <div className="absolute left-4 top-4 bottom-4 flex w-16 flex-col-reverse gap-px">
          {(cfg?.multipliers ?? []).slice(0, 18).map((m, i) => (
            <div key={i} className={cn('num flex-1 px-1 text-right text-[10px] leading-none', i < pumps ? 'bg-acid/80 text-ink-0' : 'text-paper/30')} style={{ display: 'grid', alignItems: 'center' }}>
              {m}×
            </div>
          ))}
        </div>
        <AnimatePresence mode="wait">
          {!popped ? (
            <motion.div key="balloon" className="relative" animate={{ scale, rotate: Math.sin(pumps) * 4 }} exit={{ scale: scale * 1.4, opacity: 0, transition: { duration: 0.12 } }} transition={{ type: 'spring', stiffness: 260, damping: 11 }}>
              <motion.svg key={puff} viewBox="0 0 200 300" className="h-[360px] w-[240px] drop-shadow-[0_30px_30px_rgba(0,0,0,.6)]" animate={{ scaleX: [1, 1.04, 1], scaleY: [1, 0.97, 1] }} transition={{ duration: 0.3 }}>
                <defs>
                  <radialGradient id="bl" cx="38%" cy="32%">
                    <stop offset="0" stopColor="#ffd0c4" />
                    <stop offset=".35" stopColor="#ff6a4a" />
                    <stop offset="1" stopColor="#8a1c0b" />
                  </radialGradient>
                </defs>
                <path d="M100 10C150 10 185 50 185 105c0 60-45 110-85 120C60 215 15 165 15 105 15 50 50 10 100 10z" fill="url(#bl)" />
                <ellipse cx="68" cy="70" rx="18" ry="30" fill="#fff" opacity=".35" transform="rotate(-25 68 70)" />
                <path d="M92 226l8 12 8-12z" fill="#8a1c0b" />
                <path d="M100 238c-8 18 10 26 0 44" stroke="#ece8df" strokeWidth="2" fill="none" />
                <text x="100" y="120" textAnchor="middle" fontFamily="Archivo Variable" fontWeight="850" style={{ fontStretch: '62%' }} fontSize="46" fill="#08080a" opacity=".55">{(state?.multiplier ?? 1).toFixed(2)}×</text>
              </motion.svg>
            </motion.div>
          ) : (
            <motion.div key="pop" className="relative h-[360px] w-[360px]">
              {Array.from({ length: 16 }).map((_, i) => (
                <motion.span
                  key={i}
                  className="absolute left-1/2 top-1/2 block h-6 w-3 rounded-full bg-ember"
                  initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                  animate={{ x: Math.cos((i / 16) * Math.PI * 2) * (120 + (i % 3) * 40), y: Math.sin((i / 16) * Math.PI * 2) * (120 + (i % 4) * 30), rotate: i * 80, opacity: 0 }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                />
              ))}
              <motion.div className="display absolute inset-0 grid place-items-center text-8xl text-ember" initial={{ scale: 0.3 }} animate={{ scale: [0.3, 1.3, 1] }}>POP</motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <ResultBand show={show && !!state && !state.active && !state.popped} tone="win" title={`${state?.multiplier.toFixed(2)}×`} sub={`+${fmt(state?.payout ?? 0)} coins`} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
