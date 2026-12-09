import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { ResultBand } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { api } from '@/lib/api';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = Settled & { joker: Card; andar: Card[]; bahar: Card[]; winner: 'andar' | 'bahar'; count: number; side: string; lines: Record<string, number> };
type Side = { id: string; lo: number; hi: number; m: number; p: number };

export default function AndarBahar() {
  const chips = useChipBets(1);
  const g = useInstant<R>('andarbahar', 'Andar Bahar', '#e6c27a');
  const [dealt, setDealt] = useState(0);
  const [show, setShow] = useState(false);
  const [sides, setSides] = useState<Side[]>([]);
  const skip = useRef(false);
  useEffect(() => {
    api('/games/andarbahar/table', { silent: true }).then((t) => setSides(t.sides)).catch(() => {});
  }, []);
  const r = g.last;
  const deal = () =>
    g.play({ bets: chips.bets }, async (res) => {
      setShow(false);
      skip.current = false;
      setDealt(0);
      await sleep(500);
      for (let i = 1; i <= res.count; i++) {
        setDealt(i);
        if (i % 2) sfx.tick();
        if (!skip.current) await sleep(Math.max(70, 260 - i * 8));
      }
      await sleep(400);
      setShow(true);
    });
  const pile = (side: 'andar' | 'bahar') => {
    const cards = r?.[side] ?? [];
    const visible = cards.filter((_, k) => (side === 'andar' ? 2 * k + 1 : 2 * k + 2) <= dealt);
    const won = show && r?.winner === side;
    return (
      <div className={cn('relative flex flex-1 flex-col items-center gap-3 p-4', won && 'bg-acid/[.07]')}>
        <div className={cn('display text-5xl', side === 'andar' ? 'text-gold' : 'text-ice')}>{side}</div>
        <div className="relative h-[150px] w-full max-w-[260px]">
          {visible.map((c, k) => (
            <div key={k} className="absolute top-0" style={{ left: `${Math.min(k * 9, 150)}px`, zIndex: k }}>
              <PlayingCard card={c} size="md" state={show && k === visible.length - 1 && won ? 'win' : undefined} />
            </div>
          ))}
        </div>
        <div className="label text-paper/40">{visible.length} cards</div>
      </div>
    );
  };
  return (
    <GameShell
      id="andarbahar"
      info={
        <>
          <p>The joker card is turned face up. Cards are then dealt one at a time — first to Andar, then Bahar, alternating — until a card matches the joker's rank. Back the side where the match lands.</p>
          <p>Andar pays 0.9:1 (it is dealt first, so it wins slightly more often), Bahar pays 1:1. Side bets pay on how many cards it takes to find the match.</p>
        </>
      }
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={g.busy} />
          </div>
          <div>
            <Label index="02">Cards dealt</Label>
            <div className="grid grid-cols-2 gap-1">
              {sides.map((s) => (
                <BetSpot key={s.id} id={s.id} bets={chips.bets} place={chips.place} disabled={g.busy} win={show && r?.side === s.id} className="h-14">
                  <div className="flex h-full items-center justify-between px-2.5">
                    <span className="num text-[13px]">{s.lo}–{s.hi}</span>
                    <span className="num text-[11px] text-paper/45">{s.m}×</span>
                  </div>
                </BetSpot>
              ))}
            </div>
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={g.busy} />
          {g.busy && dealt > 0 ? (
            <Button size="xl" variant="line" className="w-full" onClick={() => (skip.current = true)} label="Skip deal" />
          ) : (
            <Button size="xl" className="w-full" onClick={deal} loading={g.busy} disabled={!chips.total} label="Deal" data-cursor="DEAL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col">
        <div className="flex items-center justify-center gap-4 border-b border-paper/10 p-5">
          <div className="label text-paper/45">Joker</div>
          {r ? <PlayingCard key={`j-${r.joker.r}${r.joker.s}-${g.tape.length}`} card={r.joker} size="md" state={show ? 'win' : undefined} /> : <PlayingCard card={null} hidden size="md" />}
          <motion.div key={dealt} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="num w-16 text-center text-3xl">{dealt || '—'}</motion.div>
        </div>
        <div className="flex flex-1 divide-x divide-paper/10">
          {pile('andar')}
          {pile('bahar')}
        </div>
        <div className="grid grid-cols-2 border-t border-paper/10">
          <BetSpot id="andar" bets={chips.bets} place={chips.place} disabled={g.busy} label="Andar" sub="0.9:1" win={show && r?.winner === 'andar'} className="h-24 border-0 border-r" />
          <BetSpot id="bahar" bets={chips.bets} place={chips.place} disabled={g.busy} label="Bahar" sub="1:1" win={show && r?.winner === 'bahar'} className="h-24 border-0" />
        </div>
        <ResultBand show={show && !!r} tone={r && r.payout > r.amount ? 'win' : r && r.payout === r.amount ? 'push' : 'lose'} title={r ? `${r.winner} on card ${r.count}` : ''} sub={r ? `paid ${fmt(r.payout)} on ${fmt(r.amount)}` : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
