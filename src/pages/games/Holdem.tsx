import { useState } from 'react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, type Card } from '@/components/games/PlayingCard';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { celebrate } from '@/components/games/kit';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = {
  active: boolean; amount: number; player: Card[]; dealer: (Card | null)[]; board: Card[]; playerHand: string; playerBest: number[]; call: number; folded: boolean;
  dealerHand?: string; dealerBest?: number[]; finalHand?: string; finalBest?: number[]; qualifies?: boolean; outcome?: string; antePays?: number;
  lines?: { ante: number; call: number }; multiplier?: number; payout?: number; balance?: number;
};
const ANTE: [string, number][] = [['Royal flush', 100], ['Straight flush', 20], ['Four of a kind', 10], ['Full house', 3], ['Flush', 2], ['Straight or lower', 1]];
const OUTCOME: Record<string, [string, 'win' | 'lose' | 'push']> = {
  win: ['You take it', 'win'], noqualify: ['Dealer does not qualify', 'win'], push: ['Split pot', 'push'], lose: ['Dealer wins', 'lose'], fold: ['Folded', 'lose'],
};

export default function Holdem() {
  const [amount, setAmount] = useBetAmount('holdem', 1);
  const [show, setShow] = useState(false);
  const round = useRound<R>('holdem', (r) => {
    setShow(true);
    celebrate(r.multiplier ?? 0, r.payout ?? 0, "Casino Hold'em");
  });
  const { state, playing, busy } = round;
  const done = !!state && !state.active;
  const best = new Set(done ? state?.finalBest : state?.playerBest);
  const dBest = new Set(done ? state?.dealerBest : []);
  const outcome = done ? OUTCOME[state?.outcome ?? 'lose'] : null;
  const board = state?.board ?? [];
  return (
    <GameShell
      id="holdem"
      info={
        <>
          <p>Post an ante. You and the dealer get two cards each and the flop is dealt. Call (twice the ante) to see the turn and river, or fold.</p>
          <p>Best five of seven cards wins. The dealer qualifies with a pair of fours or better — if not, the ante pays by the table and the call pushes. Win and the ante pays by the table plus the call pays 1:1.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02">Ante pays</Label>
            {ANTE.map(([n, m]) => (
              <div key={n} className={cn('flex justify-between border-b border-paper/[.07] py-1.5 text-[13px]', done && state?.antePays === m && (state?.outcome === 'win' || state?.outcome === 'noqualify') && 'text-acid')}>
                <span>{n}</span>
                <span className="num">{m}:1</span>
              </div>
            ))}
          </div>
          {playing ? (
            <div className="grid grid-cols-2 gap-2">
              <Button size="xl" variant="ember" onClick={() => round.act('fold')} loading={busy} label="Fold" />
              <Button size="xl" onClick={() => { sfx.bet(); round.act('call'); }} loading={busy} label={`Call ${fmt(state ? state.amount * 2 : amount * 2)}`} data-cursor="CALL" />
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); sfx.bet(); round.start({ amount }); }} loading={busy} label="Deal" data-cursor="DEAL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[620px] flex-col items-center justify-between gap-5 overflow-hidden px-3 py-8">
        <div className="pointer-events-none absolute inset-x-[4%] top-[22%] bottom-[18%] rounded-[50%] border border-acid/10 bg-[radial-gradient(closest-side,rgba(212,255,58,.05),transparent)]" />
        <div className="relative flex flex-col items-center gap-2">
          <div className="label text-paper/45">Dealer {state?.dealerHand && <span className="text-paper">· {state.dealerHand}{state.qualifies === false && ' — no qualify'}</span>}</div>
          <div className="flex gap-2">
            {(state?.dealer ?? [null, null]).map((c, i) => (
              <PlayingCard key={`d${i}-${c ? c.r + c.s : 'x'}`} card={c} hidden={!c} size="md" delay={i * 0.06} state={done && c ? (dBest.has(i) ? 'win' : 'dim') : undefined} />
            ))}
          </div>
        </div>
        <div className="relative flex flex-wrap justify-center gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <PlayingCard key={`b${i}-${board[i] ? board[i].r + board[i].s : 'x'}`} card={board[i] ?? null} hidden={!board[i]} size="md" delay={0.2 + i * 0.07} state={board[i] && (best.has(2 + i) ? 'win' : done ? 'dim' : undefined) || undefined} />
          ))}
        </div>
        <div className="relative flex flex-col items-center gap-2">
          <div className="flex gap-2">
            {(state?.player ?? [null, null]).map((c, i) => (
              <PlayingCard key={`p${i}-${c ? c.r + c.s : 'x'}`} card={c} size="lg" delay={0.1 + i * 0.06} state={c && best.has(i) ? 'win' : undefined} />
            ))}
          </div>
          <div className="display text-4xl text-acid">{(done ? state?.finalHand : state?.playerHand) ?? 'Hold the best five'}</div>
        </div>
        <ResultBand
          show={show && !!outcome}
          tone={outcome?.[1] ?? 'lose'}
          title={outcome?.[0]}
          sub={done ? `${state?.finalHand ?? ''} vs ${state?.dealerHand ?? ''} · ${(state?.payout ?? 0) > 0 ? `paid ${fmt(state?.payout ?? 0)}` : 'stake lost'}` : ''}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
