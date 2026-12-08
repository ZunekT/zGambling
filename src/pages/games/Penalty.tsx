import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Kick = { zone: number; dive: number[]; goal: boolean };
type R = { active: boolean; amount: number; mode: 'classic' | 'hard'; kicks: Kick[]; goals: number; max: number; multiplier: number; next: number | null; saved: boolean; payout?: number; balance?: number };
const ZONES = ['Left', 'Centre', 'Right'];
const ZX = [-1, 0, 1];

function Keeper({ dive }: { dive: number[] | null }) {
  const d = dive?.[0];
  const x = d === undefined ? 0 : ZX[d] * 120;
  const rot = d === undefined ? 0 : ZX[d] * 70;
  return (
    <motion.svg viewBox="0 0 120 120" className="absolute bottom-[18%] left-1/2 h-32 w-32 -translate-x-1/2" animate={{ x, rotate: rot, y: d === 1 ? -20 : 0 }} transition={{ type: 'spring', stiffness: 180, damping: 14 }}>
      <circle cx="60" cy="22" r="13" fill="#ece8df" />
      <rect x="42" y="36" width="36" height="40" rx="8" fill="#d4ff3a" />
      <path d="M42 44L14 22M78 44l28-22" stroke="#d4ff3a" strokeWidth="10" strokeLinecap="round" />
      <circle cx="12" cy="20" r="8" fill="#ece8df" />
      <circle cx="108" cy="20" r="8" fill="#ece8df" />
      <path d="M50 76l-8 34M70 76l8 34" stroke="#141417" strokeWidth="10" strokeLinecap="round" />
    </motion.svg>
  );
}

export default function Penalty() {
  const [amount, setAmount] = useBetAmount('penalty', 1);
  const [mode, setMode] = useState<'classic' | 'hard'>('classic');
  const [kick, setKick] = useState<null | { zone: number; dive: number[]; goal: boolean; id: number }>(null);
  const [aim, setAim] = useState<number | null>(null);
  const [show, setShow] = useState(false);
  const round = useRound<R>('penalty', (r) => {
    setTimeout(() => {
      setShow(true);
      if (r.saved) {
        sfx.lose();
        useScene.getState().flash('#ff4d2d');
      } else {
        sfx.win();
        if (r.multiplier >= 10) showBigWin(r.payout ?? 0, r.multiplier, 'Penalty');
        else fx.coins(innerWidth * 0.4, innerHeight * 0.4, 30, 1.1);
      }
    }, r.kicks.length && r.saved ? 700 : 0);
  });
  const { state, playing, busy } = round;
  const shoot = async (zone: number) => {
    if (!playing || busy) return;
    setAim(zone);
    sfx.whoosh();
    const r = await round.act('kick', { zone });
    const k = r?.kicks?.[r.kicks.length - 1];
    if (k) {
      setKick({ ...k, id: Date.now() });
      await sleep(450);
      if (k.goal) {
        sfx.gem();
        useScene.getState().flash('#d4ff3a');
      }
    }
  };
  const kicks = state?.kicks ?? [];
  return (
    <GameShell
      id="penalty"
      info={<p>Five penalties. Pick a corner for each kick — the keeper dives at random. Score to multiply your stake; get saved and the run is over. In hard mode the keeper covers two of the three zones.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={mode === 'classic' ? 'keeper covers 1/3' : 'keeper covers 2/3'}>Mode</Label>
            <Segmented value={mode} onChange={setMode} disabled={playing} options={[{ value: 'classic', label: 'Classic' }, { value: 'hard', label: 'Hard' }]} />
          </div>
          <div>
            <Stat label="Goals" value={`${state?.goals ?? 0} / 5`} />
            <Stat label="Current" value={`${(state?.multiplier ?? 1).toFixed(2)}×`} tone="acid" />
            <Stat label="Next goal" value={state?.next ? `${state.next.toFixed(2)}×` : '—'} />
          </div>
          {playing ? (
            <Button size="xl" variant="paper" className="w-full" onClick={() => round.act('cashout')} disabled={busy || !state?.goals} label={state?.goals ? `Cash ${fmt((state.amount ?? 0) * state.multiplier)}` : 'Score first'} />
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); setKick(null); setAim(null); sfx.bet(); round.start({ amount, mode }); }} loading={busy} label="Step up" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-end overflow-hidden bg-[linear-gradient(180deg,transparent_55%,rgba(212,255,58,.06))] pb-6">
        <div className="absolute inset-x-0 bottom-0 h-[38%] bg-[repeating-linear-gradient(90deg,rgba(236,232,223,.03)_0_60px,transparent_60px_120px)]" />
        <div className="relative mb-4 h-[300px] w-[min(92%,640px)]">
          <div className="absolute inset-0 border-x-[6px] border-t-[6px] border-paper" />
          <div className="absolute inset-[6px] bg-[linear-gradient(rgba(236,232,223,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(236,232,223,.12)_1px,transparent_1px)] bg-[length:22px_22px]" />
          <div className="absolute inset-[6px] grid grid-cols-3">
            {ZONES.map((z, i) => (
              <button key={z} disabled={!playing || busy} onClick={() => shoot(i)} data-cursor={playing ? 'SHOOT' : undefined} className={cn('group relative border-x border-dashed border-paper/10 transition-colors', playing && 'hover:bg-acid/10')}>
                <span className={cn('label absolute bottom-2 left-1/2 -translate-x-1/2 transition-opacity', playing ? 'text-acid opacity-60 group-hover:opacity-100' : 'opacity-0')}>{z}</span>
              </button>
            ))}
          </div>
          <Keeper dive={kick?.dive ?? null} key={kick?.id ?? 'idle'} />
          <AnimatePresence>
            {kick && (
              <motion.div
                key={kick.id}
                className="absolute h-10 w-10 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#ece8df_50%,#8d8f96)] shadow-[0_8px_14px_rgba(0,0,0,.6)]"
                initial={{ left: '50%', top: '160%', scale: 1.6 }}
                animate={{ left: `${(kick.zone * 33.3 + 16.6)}%`, top: kick.goal ? '30%' : '55%', scale: 0.8, x: '-50%' }}
                transition={{ duration: 0.45, ease: [0.3, 0.6, 0.3, 1] }}
              />
            )}
          </AnimatePresence>
          {aim !== null && !kick && <div className="absolute top-1/3 h-3 w-3 -translate-x-1/2 rounded-full bg-acid" style={{ left: `${aim * 33.3 + 16.6}%` }} />}
        </div>
        <div className="flex gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className={cn('grid h-9 w-9 place-items-center rounded-full border text-sm font-bold', i >= kicks.length ? 'border-paper/15 text-paper/30' : kicks[i].goal ? 'border-acid bg-acid text-ink-0' : 'border-ember bg-ember text-ink-0')}>
              {i < kicks.length ? (kicks[i].goal ? '✓' : '✕') : i + 1}
            </span>
          ))}
        </div>
        <ResultBand show={show && !!state && !state.active} tone={state?.saved ? 'lose' : 'win'} title={state?.saved ? 'Saved.' : `${state?.multiplier.toFixed(2)}×`} sub={state?.saved ? 'the keeper read it' : `+${fmt(state?.payout ?? 0)} coins`} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
