import { useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type R = { active: boolean; amount: number; cards: Card[]; hand: string; drawn: boolean; pays: Record<string, number>; multiplier?: number; payout?: number; balance?: number };
const HANDS: [string, string][] = [
  ['royal', 'Royal flush'], ['straightFlush', 'Straight flush'], ['four', 'Four of a kind'], ['fullHouse', 'Full house'], ['flush', 'Flush'],
  ['straight', 'Straight'], ['three', 'Three of a kind'], ['twoPair', 'Two pair'], ['jacks', 'Jacks or better'],
];
const PAYS: Record<string, number> = { royal: 800, straightFlush: 50, four: 25, fullHouse: 9, flush: 6, straight: 4, three: 3, twoPair: 2, jacks: 1 };

export default function VideoPoker() {
  const [amount, setAmount] = useBetAmount('videopoker', 1);
  const [hold, setHold] = useState([false, false, false, false, false]);
  const [show, setShow] = useState(false);
  const round = useRound<R>('videopoker', (r) => {
    setShow(true);
    const m = r.multiplier ?? 0;
    if (m >= 25) showBigWin(r.payout ?? 0, m, 'Video Poker');
    else if (m > 0) {
      sfx.win();
      fx.coins(innerWidth * 0.4, innerHeight * 0.5, 10 + m * 4, 1);
      useScene.getState().flash('#e6c27a');
    } else sfx.lose();
  });
  const { state, playing, busy } = round;
  const deal = async () => {
    setShow(false);
    setHold([false, false, false, false, false]);
    sfx.bet();
    await round.start({ amount });
    sfx.whoosh();
  };
  const draw = () => {
    sfx.click();
    round.act('draw', { hold });
  };
  const toggle = (i: number) => {
    if (!playing) return;
    sfx.tick();
    setHold((h) => h.map((x, k) => (k === i ? !x : x)));
  };
  const current = state?.hand ?? 'none';
  return (
    <GameShell
      id="videopoker"
      info={<p>Jacks or Better. You're dealt five cards — click to hold any of them, then draw to replace the rest. The final hand pays according to the table (multiples of your stake).</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02">Paytable</Label>
            <div className="border-t border-paper/10">
              {HANDS.map(([id, name]) => (
                <div key={id} className={cn('flex items-center justify-between border-b border-paper/[.07] px-2 py-1.5 text-[13px] transition-colors', current === id && (state?.drawn ? 'bg-acid text-ink-0' : 'bg-paper/10'))}>
                  <span>{name}</span>
                  <span className="num font-semibold">{PAYS[id]}×</span>
                </div>
              ))}
            </div>
          </div>
          {playing ? (
            <Button size="xl" className="w-full" onClick={draw} loading={busy} label={`Draw ${5 - hold.filter(Boolean).length}`} data-cursor="DRAW" />
          ) : (
            <Button size="xl" className="w-full" onClick={deal} loading={busy} label="Deal" data-cursor="DEAL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-center gap-8 p-4">
        <div className="label text-paper/40">{playing ? 'Click cards to hold · then draw' : state ? 'Deal again' : 'Jacks or better · 9/6 paytable'}</div>
        <div className="flex flex-wrap justify-center gap-3">
          {(state?.cards ?? Array(5).fill(null)).map((c: Card | null, i: number) => (
            <div key={`${state?.drawn ? 'd' : 'h'}-${i}-${c ? c.r + c.s : 'x'}`} className="flex flex-col items-center gap-2">
              <PlayingCard card={c} size="lg" delay={i * 0.08} onClick={() => toggle(i)} selected={playing && hold[i]} state={state?.drawn && state.hand !== 'none' ? 'win' : undefined} />
              <motion.span animate={{ opacity: playing && hold[i] ? 1 : 0, y: playing && hold[i] ? 0 : -6 }} className="label bg-acid px-2 py-0.5 font-bold text-ink-0">Held</motion.span>
            </div>
          ))}
        </div>
        {state && current !== 'none' && <div className="display text-5xl text-acid">{HANDS.find(([id]) => id === current)?.[1]}</div>}
        <ResultBand
          show={show && !!state && !state.active}
          tone={(state?.multiplier ?? 0) > 0 ? 'win' : 'lose'}
          title={(state?.multiplier ?? 0) > 0 ? HANDS.find(([id]) => id === current)?.[1] : 'No hand'}
          sub={(state?.multiplier ?? 0) > 0 ? `${state?.multiplier}× · +${fmt(state?.payout ?? 0)}` : 'stake lost'}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
