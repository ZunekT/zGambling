import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Opt = { p: number; label: string; mult: number };
type R = {
  active: boolean; amount: number; current: Card; history: { card: Card; guess: string; ok: boolean }[]; steps: number; multiplier?: number;
  options: { hi: Opt; lo: Opt }; lost: boolean; payout?: number; balance?: number;
};

export default function Hilo() {
  const [amount, setAmount] = useBetAmount('hilo', 1);
  const [show, setShow] = useState(false);
  const round = useRound<R>('hilo', (r) => {
    setShow(true);
    if (r.lost) {
      sfx.lose();
      useScene.getState().flash('#ff4d2d');
    } else {
      sfx.win();
      if ((r.multiplier ?? 0) >= 10) showBigWin(r.payout ?? 0, r.multiplier ?? 0, 'Hi-Lo');
      else fx.coins(innerWidth * 0.4, innerHeight * 0.5, 30, 1);
    }
  });
  const { state, playing, busy } = round;
  const guess = async (dir: 'hi' | 'lo') => {
    sfx.click();
    const r = await round.act('guess', { dir });
    if (r?.active) sfx.gem();
  };
  const hist = state?.history ?? [];
  return (
    <GameShell
      id="hilo"
      info={
        <>
          <p>A card is dealt. Call whether the next one is higher (or the same) or lower (or the same). Every correct call multiplies your stake by the inverse of its probability (with a 1% edge applied once).</p>
          <p>Skip a card you don't like. Cash out whenever you want — one wrong call loses the stake.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          {playing && state ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                {(['hi', 'lo'] as const).map((d) => (
                  <button key={d} disabled={busy} onClick={() => guess(d)} className="group rounded-[3px] border border-paper/12 p-3 text-left transition hover:border-acid hover:bg-acid hover:text-ink-0 disabled:opacity-40">
                    <div className="display text-3xl">{d === 'hi' ? '▲' : '▼'} {state.options[d].label.split(' ')[0]}</div>
                    <div className="label mt-1 opacity-60">{state.options[d].label} · {(state.options[d].p * 100).toFixed(1)}%</div>
                    <div className="num mt-1 text-sm font-semibold">{state.options[d].mult.toFixed(2)}×</div>
                  </button>
                ))}
              </div>
              <div>
                <Stat label="Current" value={`${(state.multiplier ?? 1).toFixed(2)}×`} tone="acid" />
                <Stat label="Correct calls" value={state.steps} />
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <Button size="xl" variant="paper" disabled={busy || !state.steps} onClick={() => round.act('cashout')} label={state.steps ? `Cash ${fmt(state.amount * (state.multiplier ?? 1))}` : 'Cash out'} />
                <Button size="xl" variant="line" disabled={busy} onClick={() => round.act('skip')} label="Skip" />
              </div>
            </>
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); sfx.bet(); round.start({ amount }); }} loading={busy} label="Draw first card" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-center gap-10 p-6">
        <div className="flex items-end gap-8">
          {state && (
            <>
              <div className="hidden text-center md:block">
                <div className="label text-paper/35">Lower or same</div>
                <div className="display text-5xl text-paper/30">{(state.options.lo.p * 100).toFixed(0)}%</div>
              </div>
              <AnimatePresence mode="popLayout">
                <motion.div key={hist.length} initial={{ scale: 0.8, rotateY: 90 }} animate={{ scale: 1, rotateY: 0 }} exit={{ x: -200, opacity: 0, rotate: -15 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}>
                  <PlayingCard card={state.current} size="lg" state={state.lost ? 'lose' : undefined} className="scale-[1.35]" />
                </motion.div>
              </AnimatePresence>
              <div className="hidden text-center md:block">
                <div className="label text-paper/35">Higher or same</div>
                <div className="display text-5xl text-paper/30">{(state.options.hi.p * 100).toFixed(0)}%</div>
              </div>
            </>
          )}
          {!state && <div className="display text-7xl text-paper/15">Draw a card</div>}
        </div>
        <div className="flex max-w-full gap-1.5 overflow-x-auto px-2 pb-2" data-lenis-prevent>
          {hist.map((h, i) => (
            <div key={i} className="relative flex shrink-0 flex-col items-center gap-1">
              <PlayingCard card={h.card} size="sm" state={!h.ok ? 'lose' : undefined} />
              <span className={cn('label', h.guess === 'start' ? 'text-paper/30' : h.guess === 'skip' ? 'text-paper/40' : h.ok ? 'text-acid' : 'text-ember')}>
                {h.guess === 'start' ? 'start' : h.guess === 'skip' ? 'skip' : h.guess === 'hi' ? '▲' : '▼'}
              </span>
            </div>
          ))}
        </div>
        <ResultBand
          show={show && !!state && !state.active}
          tone={state?.lost ? 'lose' : 'win'}
          title={state?.lost ? 'Wrong call' : `${(state?.multiplier ?? 0).toFixed(2)}×`}
          sub={state?.lost ? 'stake lost' : `+${fmt(state?.payout ?? 0)} coins`}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
