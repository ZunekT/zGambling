import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { Chip } from '@/components/games/Chips';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { celebrate } from '@/components/games/kit';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = {
  active: boolean; amount: number; player: Card[]; dealer: (Card | null)[]; playerHand: string; playerCat: string; advice: 'play' | 'fold';
  ante: number; pairPlus: number; play: number; folded: boolean; dealerHand?: string; qualifies?: boolean; outcome?: string;
  lines?: { ante: number; play: number; bonus: number; pairPlus: number }; multiplier?: number; payout?: number; balance?: number;
};
const PP: [string, string, number][] = [['straightFlush', 'Straight flush', 40], ['trips', 'Three of a kind', 30], ['straight', 'Straight', 6], ['flush', 'Flush', 4], ['pair', 'Pair', 1]];
const BONUS: [string, string, number][] = [['straightFlush', 'Straight flush', 5], ['trips', 'Three of a kind', 4], ['straight', 'Straight', 1]];
const OUTCOME: Record<string, [string, 'win' | 'lose' | 'push']> = {
  win: ['You beat the dealer', 'win'], noqualify: ['Dealer does not open', 'win'], push: ['Push', 'push'], lose: ['Dealer wins', 'lose'], fold: ['Folded', 'lose'],
};

function Spot({ label, value, hot }: { label: string; value: number; hot?: boolean }) {
  return (
    <div className={cn('relative grid h-20 w-20 place-items-center rounded-full border-2 border-dashed transition-colors sm:h-24 sm:w-24', hot ? 'border-acid bg-acid/10' : 'border-paper/20')}>
      <span className="label absolute -bottom-6 whitespace-nowrap text-paper/45">{label}</span>
      <AnimatePresence>
        {value > 0 && (
          <motion.div initial={{ y: -40, opacity: 0, scale: 0.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} className="flex flex-col items-center">
            <Chip value={value} size={40} />
            <span className="num mt-0.5 text-[10px] text-paper/70">{fmt(value)}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ThreeCard() {
  const [amount, setAmount] = useBetAmount('threecard', 1);
  const [pp, setPp] = useState<0 | 0.5 | 1>(0);
  const [show, setShow] = useState(false);
  const round = useRound<R>('threecard', (r) => {
    setShow(true);
    celebrate(r.multiplier ?? 0, r.payout ?? 0, 'Three Card Poker', '#e6c27a');
  });
  const { state, playing, busy } = round;
  const deal = () => {
    setShow(false);
    sfx.bet();
    round.start({ amount, pairPlus: Math.round(amount * pp * 100) / 100 });
  };
  const outcome = state && !state.active ? OUTCOME[state.outcome ?? 'lose'] : null;
  return (
    <GameShell
      id="threecard"
      info={
        <>
          <p>Place the ante (and optionally Pair Plus). You and the dealer get three cards. Play by matching the ante, or fold and lose it.</p>
          <p>The dealer needs queen high to open: if not, the ante pays 1:1 and the play bet pushes. If the dealer opens, the better hand wins both bets 1:1. Straights or better earn the ante bonus whatever the dealer holds. Pair Plus pays on your own three cards only.</p>
          <p>Good strategy: play queen-six-four or better, fold anything lower.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={pp ? fmt(amount * pp) : 'off'}>Pair Plus</Label>
            <Segmented value={pp} onChange={setPp} disabled={playing || busy} options={[{ value: 0, label: 'Off' }, { value: 0.5, label: '½ ante' }, { value: 1, label: '= ante' }]} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[{ t: 'Pair Plus', rows: PP }, { t: 'Ante bonus', rows: BONUS }].map((tb) => (
              <div key={tb.t}>
                <div className="label mb-1 text-paper/40">{tb.t}</div>
                {tb.rows.map(([id, n, m]) => (
                  <div key={id} className={cn('flex justify-between border-b border-paper/[.07] py-1 text-[12px]', state?.playerCat === id && 'text-acid')}>
                    <span>{n}</span>
                    <span className="num">{m}:1</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          {playing ? (
            <div className="space-y-2">
              <div className="label flex justify-between rounded-[2px] border border-paper/10 px-3 py-2 text-paper/50">
                <span>Strategy says</span>
                <span className={state?.advice === 'play' ? 'text-acid' : 'text-ember'}>{state?.advice}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button size="xl" variant="ember" onClick={() => round.act('fold')} loading={busy} label="Fold" />
                <Button size="xl" onClick={() => { sfx.bet(); round.act('play'); }} loading={busy} label={`Play ${fmt(state?.ante ?? amount)}`} data-cursor="PLAY" />
              </div>
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={deal} loading={busy} label="Deal" data-cursor="DEAL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[600px] flex-col items-center justify-between gap-6 overflow-hidden bg-[radial-gradient(120%_80%_at_50%_110%,rgba(230,194,122,.10),transparent_60%)] px-4 py-8">
        <div className="pointer-events-none absolute left-1/2 top-[46%] h-[160%] w-[150%] -translate-x-1/2 rounded-[50%] border border-gold/15" />
        <div className="relative flex flex-col items-center gap-3">
          <div className="label text-paper/45">
            Dealer {state?.dealerHand ? <span className="ml-2 text-paper">· {state.dealerHand}{state.qualifies === false && ' — does not open'}</span> : '· queen high to open'}
          </div>
          <div className="flex gap-3">
            {(state?.dealer ?? [null, null, null]).map((c, i) => (
              <PlayingCard key={`d${i}-${c ? c.r + c.s : 'x'}`} card={c} hidden={!c} size="md" delay={i * 0.08} state={outcome && c ? (state?.outcome === 'lose' ? 'win' : 'dim') : undefined} />
            ))}
          </div>
        </div>
        <div className="relative flex gap-8 pb-4 sm:gap-12">
          <Spot label="Pair Plus" value={state?.pairPlus ?? 0} hot={!!state?.lines?.pairPlus} />
          <Spot label="Ante" value={state?.ante ?? 0} hot={!!state && !state.active && (state.lines?.ante ?? 0) > 0} />
          <Spot label="Play" value={state?.play ?? 0} hot={!!state && !state.active && (state.lines?.play ?? 0) > state.play} />
        </div>
        <div className="relative flex flex-col items-center gap-3">
          <div className="flex gap-3">
            {(state?.player ?? [null, null, null]).map((c, i) => (
              <PlayingCard key={`p${i}-${c ? c.r + c.s : 'x'}`} card={c} size="lg" delay={0.25 + i * 0.08} state={outcome && (state?.outcome === 'win' || state?.outcome === 'noqualify') ? 'win' : undefined} />
            ))}
          </div>
          <div className="display text-4xl text-acid">{state?.playerHand ?? 'Three cards each'}</div>
        </div>
        <ResultBand
          show={show && !!outcome}
          tone={outcome?.[1] ?? 'lose'}
          title={outcome?.[0]}
          sub={state && !state.active ? `${state.playerHand} vs ${state.dealerHand} · ${(state.payout ?? 0) > 0 ? `paid ${fmt(state.payout ?? 0)}` : 'stake lost'}` : ''}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
