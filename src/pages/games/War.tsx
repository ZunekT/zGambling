import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { ResultBand } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = Settled & { player: Card; dealer: Card; tie: boolean; war: null | { burn: Card[]; player: Card; dealer: Card }; outcome: 'win' | 'lose' | 'warWin' | 'warLose'; lines: Record<string, number> };
const TITLE = { win: 'Higher card', lose: 'Dealer is higher', warWin: 'War won', warLose: 'War lost' };

export default function War() {
  const chips = useChipBets(1);
  const g = useInstant<R>('war', 'Casino War', '#ff4d2d');
  const [step, setStep] = useState(0);
  const [show, setShow] = useState(false);
  const r = g.last;
  const deal = () =>
    g.play({ bets: chips.bets }, async (res) => {
      setShow(false);
      setStep(1);
      sfx.whoosh();
      await sleep(450);
      setStep(2);
      sfx.whoosh();
      await sleep(650);
      if (res.war) {
        sfx.explode();
        setStep(3);
        await sleep(900);
        setStep(4);
        sfx.whoosh();
        await sleep(800);
      }
      setShow(true);
    });
  const Hand = ({ who }: { who: 'player' | 'dealer' }) => {
    const first = r?.[who];
    const war = r?.war?.[who];
    const won = r && step >= (r.war ? 4 : 2) ? (who === 'player') === (r.outcome === 'win' || r.outcome === 'warWin') : null;
    return (
      <div className="flex flex-col items-center gap-3">
        <div className="label text-paper/45">{who === 'player' ? 'You' : 'Dealer'}</div>
        <div className="flex items-end gap-3">
          {first && step >= (who === 'player' ? 1 : 2) ? <PlayingCard key={`${who}-${first.r}${first.s}-${g.tape.length}`} card={first} size="lg" state={r?.war ? 'dim' : won === null ? undefined : won ? 'win' : 'dim'} /> : <PlayingCard card={null} hidden size="lg" />}
          <AnimatePresence>
            {war && step >= 4 && (
              <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }}>
                <PlayingCard card={war} size="lg" state={won === null ? undefined : won ? 'win' : 'dim'} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  };
  return (
    <GameShell
      id="war"
      info={
        <>
          <p>One card each, aces high. A higher card pays your War bet 1:1. On a tie the game goes to war on its own: three cards are burned and one more card is dealt to each side. Win or tie the war and your bet pays 1:2; lose it and the bet is lost.</p>
          <p>The Tie side bet pays 16.8× when the first two cards tie.</p>
        </>
      }
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={g.busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={g.busy} />
          <Button size="xl" className="w-full" onClick={deal} loading={g.busy} disabled={!chips.total} label="Deal" data-cursor="DEAL" />
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col">
        <div className="relative flex flex-1 items-center justify-center gap-10 p-6 sm:gap-20">
          <Hand who="player" />
          <div className="flex flex-col items-center gap-2">
            <AnimatePresence mode="wait">
              <motion.div key={step >= 3 ? 'war' : 'vs'} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className={step >= 3 ? 'display text-7xl text-ember' : 'display text-5xl text-paper/20'}>
                {step >= 3 ? 'War' : 'vs'}
              </motion.div>
            </AnimatePresence>
            {r?.war && step >= 3 && (
              <div className="flex -space-x-8">
                {r.war.burn.map((_, i) => (
                  <PlayingCard key={i} card={null} hidden size="sm" delay={i * 0.08} />
                ))}
              </div>
            )}
          </div>
          <Hand who="dealer" />
        </div>
        <div className="grid grid-cols-2 border-t border-paper/10">
          <BetSpot id="war" bets={chips.bets} place={chips.place} disabled={g.busy} label="War" sub="1:1 · war pays 1:2" win={!!r && step >= 2 && show && (r.lines.war ?? 0) > 0} className="h-28 border-0 border-r" />
          <BetSpot id="tie" bets={chips.bets} place={chips.place} disabled={g.busy} label="Tie" sub="16.8× on a tie" win={!!r && show && (r.lines.tie ?? 0) > 0} className="h-28 border-0" />
        </div>
        <ResultBand show={show && !!r} tone={r && r.payout > r.amount ? 'win' : r && r.payout === r.amount ? 'push' : 'lose'} title={r ? TITLE[r.outcome] : ''} sub={r ? `paid ${fmt(r.payout)} on ${fmt(r.amount)}` : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
