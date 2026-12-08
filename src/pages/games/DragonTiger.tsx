import { useState } from 'react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { ResultBand } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';

type R = { dragon: Card; tiger: Card; winner: 'dragon' | 'tiger' | 'tie'; payout: number; amount: number; balance: number; lines: Record<string, number> };

export default function DragonTiger() {
  const chips = useChipBets(1);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<R | null>(null);
  const [step, setStep] = useState(0);
  const [beads, setBeads] = useState<R['winner'][]>([]);
  const [show, setShow] = useState(false);
  const setBalance = useStore((s) => s.setBalance);
  const deal = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setShow(false);
    setStep(0);
    sfx.bet();
    try {
      const res = await api<R>('/games/dragontiger', { body: { bets: chips.bets } });
      setBalance(useStore.getState().user!.balance - res.amount);
      setR(res);
      setStep(1);
      sfx.whoosh();
      await sleep(500);
      setStep(2);
      sfx.whoosh();
      await sleep(700);
      setBeads((b) => [...b, res.winner].slice(-48));
      setBalance(res.balance);
      setShow(true);
      if (res.payout > res.amount) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.5, 24, 1);
        useScene.getState().flash('#e6c27a');
      } else if (res.payout < res.amount) sfx.lose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  };
  const done = step >= 2;
  const Side = ({ side }: { side: 'dragon' | 'tiger' }) => (
    <div className={cn('flex flex-1 flex-col items-center justify-center gap-5 p-6', done && r?.winner === side && 'bg-acid/[.07]')}>
      <div className={cn('display text-6xl', side === 'dragon' ? 'text-ember' : 'text-gold')}>{side}</div>
      <div className="h-[158px]">{r && step >= (side === 'dragon' ? 1 : 2) ? <PlayingCard key={`${side}-${r.dragon.r}${r.tiger.r}${beads.length}`} card={r[side]} size="lg" state={done ? (r.winner === side ? 'win' : r.winner === 'tie' ? undefined : 'dim') : undefined} /> : <PlayingCard card={null} hidden size="lg" />}</div>
    </div>
  );
  return (
    <GameShell
      id="dragontiger"
      info={<p>One card to the Dragon, one to the Tiger — highest card wins (ace low). Dragon and Tiger pay 0.98:1 and push on a tie; a bet on the Tie pays 11.8:1.</p>}
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={busy} />
          <Button size="xl" className="w-full" onClick={deal} loading={busy} disabled={!chips.total} label="Deal" data-cursor="DEAL" />
          <div>
            <Label index="02">Road</Label>
            <div className="grid grid-cols-12 gap-1">
              {Array.from({ length: 48 }).map((_, i) => {
                const b = beads[i];
                return <span key={i} className={cn('aspect-square rounded-full border', !b ? 'border-paper/10' : b === 'dragon' ? 'border-ember bg-ember' : b === 'tiger' ? 'border-gold bg-gold' : 'border-acid bg-acid')} />;
              })}
            </div>
          </div>
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col">
        <div className="flex flex-1 divide-x divide-paper/10">
          <Side side="dragon" />
          <Side side="tiger" />
        </div>
        <div className="grid grid-cols-3 border-t border-paper/10">
          <BetSpot id="dragon" bets={chips.bets} place={chips.place} disabled={busy} win={done && r?.winner === 'dragon'} label="Dragon" sub="1.98×" className="border-0 border-r" />
          <BetSpot id="tie" bets={chips.bets} place={chips.place} disabled={busy} win={done && r?.winner === 'tie'} label="Tie" sub="12.8×" className="border-0 border-r" />
          <BetSpot id="tiger" bets={chips.bets} place={chips.place} disabled={busy} win={done && r?.winner === 'tiger'} label="Tiger" sub="1.98×" className="border-0" />
        </div>
        <ResultBand
          show={show && done}
          tone={r && r.payout > r.amount ? 'win' : r && r.payout === r.amount ? 'push' : 'lose'}
          title={r?.winner === 'tie' ? 'Tie' : `${r?.winner} wins`}
          sub={r ? `paid ${fmt(r.payout)}` : ''}
          onClose={() => setShow(false)}
          className="top-[40%]"
        />
      </div>
    </GameShell>
  );
}
