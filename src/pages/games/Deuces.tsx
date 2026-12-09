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

type R = { active: boolean; amount: number; cards: Card[]; hand: string; handName: string; drawn: boolean; multiplier?: number; payout?: number; balance?: number };
const HANDS: [string, string, number][] = [
  ['naturalRoyal', 'Natural royal', 800], ['fourDeuces', 'Four deuces', 200], ['wildRoyal', 'Wild royal', 25], ['fiveKind', 'Five of a kind', 16],
  ['straightFlush', 'Straight flush', 10], ['fourKind', 'Four of a kind', 4], ['fullHouse', 'Full house', 4], ['flush', 'Flush', 3], ['straight', 'Straight', 2], ['threeKind', 'Three of a kind', 1],
];

export default function Deuces() {
  const [amount, setAmount] = useBetAmount('deuces', 1);
  const [hold, setHold] = useState([false, false, false, false, false]);
  const [show, setShow] = useState(false);
  const round = useRound<R>('deuces', (r) => {
    setShow(true);
    celebrate(r.multiplier ?? 0, r.payout ?? 0, 'Deuces Wild', '#b9d6ff');
  });
  const { state, playing, busy } = round;
  const deal = async () => {
    setShow(false);
    sfx.bet();
    const r = await round.start({ amount });
    // auto-hold the deuces — they are never worth throwing away
    setHold(r?.cards ? r.cards.map((c) => c.r === 2) : [false, false, false, false, false]);
    sfx.whoosh();
  };
  const toggle = (i: number) => {
    if (!playing) return;
    sfx.tick();
    setHold((h) => h.map((x, k) => (k === i ? !x : x)));
  };
  const current = state?.hand ?? 'none';
  return (
    <GameShell
      id="deuces"
      info={<p>Five-card draw where every 2 is wild and substitutes for any card. Deuces are held for you automatically. Hold what you want to keep, draw once, and the final hand pays by the table (multiples of your stake). A royal flush without deuces pays 800×.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02">Paytable</Label>
            <div className="border-t border-paper/10">
              {HANDS.map(([id, name, m]) => (
                <div key={id} className={cn('flex items-center justify-between border-b border-paper/[.07] px-2 py-1 text-[13px] transition-colors', current === id && (state?.drawn ? 'bg-acid text-ink-0' : 'bg-paper/10'))}>
                  <span>{name}</span>
                  <span className="num font-semibold">{m}×</span>
                </div>
              ))}
            </div>
          </div>
          {playing ? (
            <Button size="xl" className="w-full" onClick={() => { sfx.click(); round.act('draw', { hold }); }} loading={busy} label={`Draw ${5 - hold.filter(Boolean).length}`} data-cursor="DRAW" />
          ) : (
            <Button size="xl" className="w-full" onClick={deal} loading={busy} label="Deal" data-cursor="DEAL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-center gap-8 p-4">
        <div className="label text-paper/40">{playing ? 'Tap cards to hold · deuces are wild' : 'Every two is wild'}</div>
        <div className="flex flex-wrap justify-center gap-3">
          {(state?.cards ?? Array(5).fill(null)).map((c: Card | null, i: number) => (
            <div key={`${state?.drawn ? 'd' : 'h'}-${i}-${c ? c.r + c.s : 'x'}`} className="relative flex flex-col items-center gap-2">
              <PlayingCard card={c} size="lg" delay={i * 0.08} onClick={() => toggle(i)} selected={playing && hold[i]} state={state?.drawn && state.hand !== 'none' ? 'win' : undefined} />
              {c?.r === 2 && <span className="label absolute -top-3 rounded-[2px] bg-ice px-1.5 font-bold text-ink-0">Wild</span>}
              <motion.span animate={{ opacity: playing && hold[i] ? 1 : 0, y: playing && hold[i] ? 0 : -6 }} className="label bg-acid px-2 py-0.5 font-bold text-ink-0">Held</motion.span>
            </div>
          ))}
        </div>
        {state && current !== 'none' && <div className="display text-5xl text-acid">{state.handName}</div>}
        <ResultBand
          show={show && !!state && !state.active}
          tone={(state?.multiplier ?? 0) > 0 ? 'win' : 'lose'}
          title={(state?.multiplier ?? 0) > 0 ? state?.handName : 'No hand'}
          sub={(state?.multiplier ?? 0) > 0 ? `${state?.multiplier}× · +${fmt(state?.payout ?? 0)}` : 'stake lost'}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
