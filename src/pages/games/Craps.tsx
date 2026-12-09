import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { Die } from '@/components/games/Dice';
import { ResultBand } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = Settled & { rolls: [number, number][]; point: number | null; results: Record<string, string>; lines: Record<string, number> };
const PROPS: [string, string, string][] = [
  ['any7', 'Any 7', '5.94×'], ['anycraps', 'Any craps', '8.91×'], ['yo11', 'Yo 11', '17.82×'], ['aces2', 'Aces', '35.64×'], ['boxcars12', 'Boxcars', '35.64×'],
];
const HARD: [string, string, string][] = [['hard4', 'Hard 4', '8.91×'], ['hard6', 'Hard 6', '10.89×'], ['hard8', 'Hard 8', '10.89×'], ['hard10', 'Hard 10', '8.91×']];

export default function Craps() {
  const chips = useChipBets(1);
  const g = useInstant<R>('craps', 'Craps');
  const [speed, setSpeed] = useState<'normal' | 'fast'>('normal');
  const [shown, setShown] = useState<[number, number][]>([]);
  const [rolling, setRolling] = useState(false);
  const [point, setPoint] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const r = g.last;
  const roll = () =>
    g.play({ bets: chips.bets }, async (res) => {
      setDone(false);
      setShown([]);
      setPoint(null);
      const t = speed === 'fast' ? 0.45 : 1;
      let pt: number | null = null;
      for (let i = 0; i < res.rolls.length; i++) {
        setRolling(true);
        sfx.whoosh();
        await sleep(620 * t);
        setRolling(false);
        sfx.reelStop();
        setShown((s) => [...s, res.rolls[i]]);
        const sum = res.rolls[i][0] + res.rolls[i][1];
        if (i === 0 && ![2, 3, 7, 11, 12].includes(sum)) pt = sum;
        setPoint(pt);
        await sleep(520 * t);
      }
      setDone(true);
    });
  const last = shown[shown.length - 1] ?? [3, 4];
  const wins = (k: string) => done && (r?.lines[k] ?? 0) > 0;
  const spot = (id: string, label: string, sub: string, cls = '') => (
    <BetSpot key={id} id={id} bets={chips.bets} place={chips.place} disabled={g.busy} win={wins(id)} className={cn('min-h-16', cls)}>
      <div className="flex h-full flex-col justify-center p-2.5">
        <div className="display text-2xl leading-none">{label}</div>
        <div className="label mt-1 text-paper/45">{sub}</div>
      </div>
    </BetSpot>
  );
  return (
    <GameShell
      id="craps"
      info={
        <>
          <p>Bet, then the shooter rolls until every bet is settled.</p>
          <p><b>Pass line:</b> 7 or 11 on the first roll wins, 2/3/12 loses, anything else becomes the point — roll it again before a 7 to win (1:1). <b>Don't pass</b> is the reverse; a 12 on the first roll pushes.</p>
          <p><b>Field</b> is one roll: 3, 4, 9, 10, 11 pay 1:1, 2 pays double, 12 pays triple. Props are one-roll bets; hardways win when the number comes as a double before a 7 or the easy way.</p>
        </>
      }
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={g.busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={g.busy} />
          <div>
            <Label index="02">Roll speed</Label>
            <Segmented value={speed} onChange={setSpeed} options={[{ value: 'normal', label: 'Normal' }, { value: 'fast', label: 'Fast' }]} />
          </div>
          <Button size="xl" className="w-full" onClick={roll} loading={g.busy} disabled={!chips.total} label="Roll" data-cursor="ROLL" />
        </>
      }
    >
      <div className="relative flex h-full min-h-[640px] flex-col">
        <div className="relative flex items-center justify-between gap-4 border-b border-paper/10 p-5">
          <div className="flex items-center gap-4">
            <Die value={last[0]} rolling={rolling} size={80} tone="ember" />
            <Die value={last[1]} rolling={rolling} size={80} tone="ember" delay={0.05} />
            <div className="num text-5xl">{rolling ? '…' : last[0] + last[1]}</div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <motion.div animate={{ backgroundColor: point ? '#ece8df' : '#141417', color: point ? '#08080a' : 'rgba(236,232,223,.4)' }} className="grid h-16 w-16 place-items-center rounded-full border border-paper/20">
              <div className="text-center leading-none">
                <div className="label text-[9px]">{point ? 'On' : 'Off'}</div>
                <div className="display text-3xl">{point ?? '—'}</div>
              </div>
            </motion.div>
            <div className="flex max-w-[260px] flex-wrap justify-end gap-1">
              <AnimatePresence>
                {shown.map((d, i) => (
                  <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} className={cn('num grid h-6 min-w-6 place-items-center rounded-[2px] px-1 text-[11px]', d[0] + d[1] === 7 ? 'bg-ember text-ink-0' : d[0] + d[1] === point ? 'bg-acid text-ink-0' : 'bg-paper/10')}>
                    {d[0] + d[1]}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-px bg-paper/10 p-px sm:grid-cols-4">
          {spot('pass', 'Pass line', '1:1', 'col-span-2 bg-ink-1')}
          {spot('dontpass', "Don't pass", '1:1 · bar 12', 'col-span-2 bg-ink-1')}
          <BetSpot id="field" bets={chips.bets} place={chips.place} disabled={g.busy} win={wins('field')} className="col-span-2 bg-ink-1 sm:col-span-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="display text-3xl">Field</div>
              <div className="flex gap-1.5">
                {[2, 3, 4, 9, 10, 11, 12].map((n) => (
                  <span key={n} className={cn('num grid h-9 w-9 place-items-center rounded-full border text-sm', n === 2 || n === 12 ? 'border-gold text-gold' : 'border-paper/25')}>{n}</span>
                ))}
              </div>
              <div className="label text-paper/45">2 pays 2:1 · 12 pays 3:1</div>
            </div>
          </BetSpot>
          {PROPS.map(([id, l, m]) => spot(id, l, m, 'bg-ink-1'))}
          {HARD.map(([id, l, m]) => spot(id, l, m, 'bg-ink-1'))}
        </div>
        <ResultBand show={done && !!r} tone={r && r.payout > r.amount ? 'win' : r && r.payout === r.amount ? 'push' : 'lose'} title={r ? (r.payout > r.amount ? `+${fmt(r.payout - r.amount)}` : r.payout === r.amount ? 'Push' : 'House takes it') : ''} sub={r ? `${r.rolls.length} roll${r.rolls.length > 1 ? 's' : ''}${r.point ? ` · point ${r.point}` : ''} · paid ${fmt(r.payout)}` : ''} onClose={() => setDone(false)} />
      </div>
    </GameShell>
  );
}
