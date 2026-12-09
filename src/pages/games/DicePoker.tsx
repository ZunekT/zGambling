import { useEffect, useState } from 'react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Die } from '@/components/games/Dice';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { celebrate } from '@/components/games/kit';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = { active: boolean; amount: number; dice: number[]; first: number[]; held: boolean[] | null; hand: string; rolled: boolean; multiplier?: number; payout?: number; balance?: number };
const HANDS: [string, string, number][] = [
  ['five', 'Five of a kind', 16], ['four', 'Four of a kind', 2], ['fullHouse', 'Full house', 1.6], ['straight', 'Straight', 1.5], ['three', 'Three of a kind', 1], ['twoPair', 'Two pair', 0.2],
];
const NAME: Record<string, string> = Object.fromEntries([...HANDS.map(([k, n]) => [k, n]), ['pair', 'One pair'], ['none', 'Nothing']]);

export default function DicePoker() {
  const [amount, setAmount] = useBetAmount('dicepoker', 1);
  const [hold, setHold] = useState([false, false, false, false, false]);
  const [rolling, setRolling] = useState(false);
  const [show, setShow] = useState(false);
  const round = useRound<R>('dicepoker', (r) => {
    setShow(true);
    celebrate(r.multiplier ?? 0, r.payout ?? 0, 'Dice Poker');
  });
  const { state, playing, busy } = round;
  useEffect(() => {
    if (!playing) setHold([false, false, false, false, false]);
  }, [playing]);
  const roll = async () => {
    setShow(false);
    setRolling(true);
    sfx.bet();
    await Promise.all([round.start({ amount }), sleep(700)]);
    setRolling(false);
    sfx.reelStop();
  };
  const reroll = async () => {
    setRolling(true);
    sfx.whoosh();
    await Promise.all([round.act('roll', { hold }), sleep(700)]);
    setRolling(false);
    sfx.reelStop();
  };
  const dice = state?.dice ?? [1, 2, 3, 4, 5];
  return (
    <GameShell
      id="dicepoker"
      info={<p>Roll five dice. Tap the dice you want to keep, then re-roll the rest once. Poker hands pay by the table: five of a kind 16×, four of a kind 2×, full house 1.6×, a straight (1-5 or 2-6) 1.5×, three of a kind returns your stake and two pair 0.2×. With good holds the game returns 99%.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02">Hands</Label>
            {HANDS.map(([id, n, m]) => (
              <div key={id} className={cn('flex justify-between border-b border-paper/[.07] px-2 py-1.5 text-[13px]', state?.hand === id && (state.rolled ? 'bg-acid text-ink-0' : 'bg-paper/10'))}>
                <span>{n}</span>
                <span className="num font-semibold">{m}×</span>
              </div>
            ))}
          </div>
          {playing ? (
            <Button size="xl" className="w-full" onClick={reroll} loading={busy || rolling} label={`Re-roll ${5 - hold.filter(Boolean).length}`} data-cursor="ROLL" />
          ) : (
            <Button size="xl" className="w-full" onClick={roll} loading={busy || rolling} label="Roll" data-cursor="ROLL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[520px] flex-col items-center justify-center gap-10 p-6">
        <div className="label text-paper/40">{playing ? 'Tap dice to hold, then re-roll the rest' : 'Five dice · one re-roll'}</div>
        <div className="flex flex-wrap justify-center gap-4">
          {dice.map((v, i) => (
            <Die
              key={i}
              value={v}
              size={88}
              rolling={rolling && !(playing && hold[i])}
              held={playing && hold[i]}
              delay={i * 0.04}
              tone={state?.rolled && (state.multiplier ?? 0) > 0 ? 'acid' : 'paper'}
              onClick={playing && !rolling ? () => { sfx.tick(); setHold((h) => h.map((x, k) => (k === i ? !x : x))); } : undefined}
            />
          ))}
        </div>
        <div className="display h-14 text-5xl text-acid">{state && !rolling ? NAME[state.hand] : ''}</div>
        <ResultBand
          show={show && !!state && !state.active}
          tone={(state?.multiplier ?? 0) >= 1 ? 'win' : (state?.multiplier ?? 0) > 0 ? 'push' : 'lose'}
          title={NAME[state?.hand ?? 'none']}
          sub={(state?.payout ?? 0) > 0 ? `${state?.multiplier}× · ${fmt(state?.payout ?? 0)}` : 'stake lost'}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
