import { useState } from 'react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { Die } from '@/components/games/Dice';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = Settled & { dice: [number, number]; total: number; lines: Record<string, number> };
const SPOTS: [string, string, string, string][] = [
  ['under', 'Under 7', '2–6', '2.376×'], ['seven', 'Seven', 'exactly 7', '5.94×'], ['over', 'Over 7', '8–12', '2.376×'],
  ['doubles', 'Doubles', 'any pair', '5.94×'], ['odd', 'Odd', 'odd total', '1.98×'], ['even', 'Even', 'even total', '1.98×'],
];

export default function LuckySeven() {
  const chips = useChipBets(1);
  const g = useInstant<R>('luckyseven', 'Lucky Seven');
  const [rolling, setRolling] = useState(false);
  const [show, setShow] = useState(false);
  const r = g.last;
  const roll = () =>
    g.play({ bets: chips.bets }, async () => {
      setShow(false);
      setRolling(true);
      sfx.whoosh();
      await sleep(900);
      setRolling(false);
      sfx.reelStop();
      await sleep(300);
      setShow(true);
    });
  const won = (k: string) => show && (r?.lines[k] ?? 0) > 0;
  const dice = r?.dice ?? [3, 4];
  return (
    <GameShell
      id="luckyseven"
      info={<p>Two dice, six bets, all paying at 99%: under seven, exactly seven, over seven, any double, odd or even total. Stack chips on as many as you like.</p>}
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={g.busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={g.busy} />
          <Button size="xl" className="w-full" onClick={roll} loading={g.busy} disabled={!chips.total} label="Roll" data-cursor="ROLL" />
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[600px] flex-col">
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
          <div className="flex gap-8">
            <Die value={dice[0]} size={130} rolling={rolling} tone="paper" />
            <Die value={dice[1]} size={130} rolling={rolling} tone="paper" delay={0.06} />
          </div>
          <div className={cn('display text-[120px] leading-none transition-colors', !rolling && r && r.total === 7 ? 'text-acid' : 'text-paper/80')}>{rolling ? '·' : r ? r.total : 7}</div>
        </div>
        <div className="grid grid-cols-3 border-t border-paper/10">
          {SPOTS.map(([id, l, sub, m]) => (
            <BetSpot key={id} id={id} bets={chips.bets} place={chips.place} disabled={g.busy} win={won(id)} className="h-24 border-0 border-b border-r">
              <div className="flex h-full flex-col justify-between p-3">
                <div className="display text-3xl leading-none">{l}</div>
                <div className="label flex justify-between text-paper/45">
                  <span>{sub}</span>
                  <span className="text-paper/80">{m}</span>
                </div>
              </div>
            </BetSpot>
          ))}
        </div>
        <ResultBand show={show && !!r} tone={r && r.payout > r.amount ? 'win' : r && r.payout === r.amount ? 'push' : 'lose'} title={r ? `${r.dice[0]} + ${r.dice[1]} = ${r.total}` : ''} sub={r ? `paid ${fmt(r.payout)} on ${fmt(r.amount)}` : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
