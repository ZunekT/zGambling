import { useState } from 'react';
import { motion } from 'motion/react';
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

type R = { player: Card[]; banker: Card[]; playerTotal: number; bankerTotal: number; winner: 'player' | 'banker' | 'tie'; payout: number; amount: number; balance: number; lines: Record<string, number> };

export default function Baccarat() {
  const chips = useChipBets(1);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<R | null>(null);
  const [shown, setShown] = useState(0);
  const [beads, setBeads] = useState<('player' | 'banker' | 'tie')[]>([]);
  const [show, setShow] = useState(false);
  const setBalance = useStore((s) => s.setBalance);

  const deal = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setShow(false);
    setShown(0);
    sfx.bet();
    try {
      const res = await api<R>('/games/baccarat', { body: { bets: chips.bets } });
      setBalance(useStore.getState().user!.balance - res.amount);
      setR(res);
      const n = res.player.length + res.banker.length;
      for (let i = 1; i <= n; i++) {
        setShown(i);
        sfx.whoosh();
        await sleep(420);
      }
      setBeads((b) => [...b, res.winner].slice(-48));
      setBalance(res.balance);
      setShow(true);
      if (res.payout > res.amount) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.5, 28, 1);
        useScene.getState().flash(res.winner === 'banker' ? '#ff4d2d' : '#d4ff3a');
      } else if (res.payout < res.amount) sfx.lose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  };

  // deal order: P1 B1 P2 B2 (P3) (B3)
  const order: ['player' | 'banker', number][] = [['player', 0], ['banker', 0], ['player', 1], ['banker', 1]];
  if (r?.player[2]) order.push(['player', 2]);
  if (r?.banker[2]) order.push(['banker', 2]);
  const visible = (side: 'player' | 'banker', i: number) => order.findIndex(([s, k]) => s === side && k === i) < shown;
  const total = (side: 'player' | 'banker') => {
    if (!r) return 0;
    return r[side].filter((_, i) => visible(side, i)).reduce((t, c) => t + (c.r >= 10 ? 0 : c.r), 0) % 10;
  };
  const done = !!r && shown >= order.length;
  const Side = ({ side }: { side: 'player' | 'banker' }) => (
    <div className={cn('flex flex-1 flex-col items-center gap-4 p-4', done && r?.winner === side && 'bg-acid/[.06]')}>
      <div className="flex items-center gap-3">
        <span className={cn('display text-4xl', side === 'banker' ? 'text-ember' : 'text-ice')}>{side}</span>
        <motion.span key={total(side)} initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="num bg-paper/10 px-2 py-0.5 text-lg font-bold">{total(side)}</motion.span>
      </div>
      <div className="flex h-[118px] gap-2">
        {(r?.[side] ?? []).map((c, i) => visible(side, i) && <PlayingCard key={i} card={c} size="md" state={done && r?.winner === side ? 'win' : undefined} className={i === 2 ? 'rotate-90' : ''} />)}
      </div>
    </div>
  );
  const winOn = (k: string) => done && (r?.lines[k] ?? 0) > 0;
  return (
    <GameShell
      id="baccarat"
      info={
        <>
          <p>Bet on the Player or Banker hand finishing closest to 9, or on a Tie. Cards count face value; tens and faces are worth zero. Third cards are drawn automatically by the standard tableau.</p>
          <p>Player pays 1:1 · Banker pays 0.95:1 · Tie pays 8:1 (Player/Banker bets push on a tie) · Pairs pay 11:1.</p>
        </>
      }
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={busy} />
          <Button size="xl" className="w-full" onClick={deal} loading={busy} disabled={!chips.total} label="Deal" data-cursor="DEAL" />
          <div>
            <Label index="02">Bead road</Label>
            <div className="grid grid-cols-12 gap-1">
              {Array.from({ length: 48 }).map((_, i) => {
                const b = beads[i];
                return <span key={i} className={cn('aspect-square rounded-full border', !b ? 'border-paper/10' : b === 'player' ? 'border-ice bg-ice' : b === 'banker' ? 'border-ember bg-ember' : 'border-acid bg-acid')} />;
              })}
            </div>
          </div>
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col">
        <div className="flex flex-1 divide-x divide-paper/10">
          <Side side="player" />
          <Side side="banker" />
        </div>
        <div className="grid grid-cols-5 border-t border-paper/10">
          <BetSpot id="pPair" bets={chips.bets} place={chips.place} disabled={busy} win={winOn('pPair')} label="P pair" sub="11:1" className="border-0 border-r" />
          <BetSpot id="player" bets={chips.bets} place={chips.place} disabled={busy} win={winOn('player') && r?.winner === 'player'} label="Player" sub="1:1" className="border-0 border-r" />
          <BetSpot id="tie" bets={chips.bets} place={chips.place} disabled={busy} win={winOn('tie')} label="Tie" sub="8:1" className="border-0 border-r" />
          <BetSpot id="banker" bets={chips.bets} place={chips.place} disabled={busy} win={winOn('banker') && r?.winner === 'banker'} label="Banker" sub="0.95:1" className="border-0 border-r" />
          <BetSpot id="bPair" bets={chips.bets} place={chips.place} disabled={busy} win={winOn('bPair')} label="B pair" sub="11:1" className="border-0" />
        </div>
        <ResultBand
          show={show && done}
          tone={r && r.payout > r.amount ? 'win' : r && r.payout === r.amount ? 'push' : 'lose'}
          title={r?.winner === 'tie' ? 'Tie' : `${r?.winner} wins`}
          sub={r ? `${r.playerTotal} — ${r.bankerTotal} · paid ${fmt(r.payout)}` : ''}
          onClose={() => setShow(false)}
          className="top-[38%]"
        />
      </div>
    </GameShell>
  );
}
