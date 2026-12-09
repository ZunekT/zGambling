import { useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { celebrate } from '@/components/games/kit';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = { active: boolean; amount: number; cards: Card[]; spread: number | null; pays: number | null; chance: number | null; raised: boolean; outcome?: string; multiplier?: number; payout?: number; balance?: number };
const PAYTABLE: [string, string][] = [['Spread 1', '5:1'], ['Spread 2', '4:1'], ['Spread 3', '2:1'], ['Spread 4–11', '1:1'], ['Three of a kind', '11:1'], ['Consecutive / pair', 'push']];
const TITLES: Record<string, string> = { win: 'In between', lose: 'Outside', trips: 'Three of a kind', pair: 'Pair — push', consecutive: 'Consecutive — push' };

export default function RedDog() {
  const [amount, setAmount] = useBetAmount('reddog', 1);
  const [show, setShow] = useState(false);
  const round = useRound<R>('reddog', (r) => {
    setShow(true);
    celebrate(r.multiplier ?? 0, r.payout ?? 0, 'Red Dog', '#ff4d2d');
  });
  const { state, playing, busy } = round;
  const cards = state?.cards ?? [];
  const lo = cards.length >= 2 ? Math.min(...cards.slice(0, 2).map((c) => (c.r === 1 ? 14 : c.r))) : 0;
  const hi = cards.length >= 2 ? Math.max(...cards.slice(0, 2).map((c) => (c.r === 1 ? 14 : c.r))) : 0;
  const done = !!state && !state.active;
  const recommend = (state?.spread ?? 0) >= 7;
  return (
    <GameShell
      id="reddog"
      info={
        <>
          <p>Two cards are dealt (aces high). If they are consecutive the hand pushes. A pair draws a third card at once: three of a kind pays 11:1, otherwise push.</p>
          <p>Otherwise the spread — how many ranks sit strictly between — sets the payout. Raise to double your stake or just call, then the third card must land in between. Raising pays off from a spread of seven.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02">Spread pays</Label>
            {PAYTABLE.map(([a, b]) => (
              <div key={a} className={cn('flex justify-between border-b border-paper/[.07] py-1.5 text-[13px]', state?.spread && a.startsWith('Spread') && ((state.spread >= 4 && a.includes('4–11')) || a === `Spread ${state.spread}`) && 'text-acid')}>
                <span>{a}</span>
                <span className="num">{b}</span>
              </div>
            ))}
          </div>
          {playing ? (
            <div className="space-y-2">
              <div className="label flex justify-between rounded-[2px] border border-paper/10 px-3 py-2 text-paper/50">
                <span>Chance in between</span>
                <span className="text-paper">{((state?.chance ?? 0) * 100).toFixed(1)}%</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button size="xl" variant="line" onClick={() => round.act('call')} loading={busy} label="Call" />
                <Button size="xl" variant={recommend ? 'acid' : 'paper'} onClick={() => { sfx.bet(); round.act('raise'); }} loading={busy} label={`Raise ${fmt(state?.amount ?? amount)}`} data-cursor="RAISE" />
              </div>
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); sfx.bet(); round.start({ amount }); }} loading={busy} label="Deal" data-cursor="DEAL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-center gap-10 p-6">
        <div className="flex items-center gap-4 sm:gap-8">
          {[0, 2, 1].map((i, k) => {
            const c = cards[i];
            const mid = i === 2;
            return (
              <div key={k} className={cn('flex flex-col items-center gap-2', mid && 'mx-2 sm:mx-6')}>
                {c ? (
                  <PlayingCard key={`${i}-${c.r}${c.s}`} card={c} size="lg" state={done && mid ? (state?.outcome === 'win' || state?.outcome === 'trips' ? 'win' : 'lose') : undefined} />
                ) : (
                  <div className={cn('grid h-[154px] w-[110px] place-items-center rounded-[6px] border-2 border-dashed', mid ? 'border-acid/40' : 'border-paper/15')}>
                    <span className="label text-paper/30">{mid ? 'Third' : 'Card'}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="h-16 text-center">
          {state?.spread ? (
            <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
              <div className="display text-6xl">Spread {state.spread}</div>
              <div className="label text-paper/50">
                pays {state.pays! - 1}:1 · needs {lo + 1 === hi - 1 ? lo + 1 : `${lo + 1}–${hi - 1}`}
                {state.raised && ' · raised'}
              </div>
            </motion.div>
          ) : (
            <div className="label text-paper/35">{state ? '' : 'Will the third card fall in between?'}</div>
          )}
        </div>
        <ResultBand
          show={show && done}
          tone={(state?.multiplier ?? 0) > 1 ? 'win' : state?.multiplier === 1 ? 'push' : 'lose'}
          title={TITLES[state?.outcome ?? 'lose']}
          sub={done ? `${(state?.payout ?? 0) > 0 ? `paid ${fmt(state?.payout ?? 0)}` : 'stake lost'}` : ''}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
