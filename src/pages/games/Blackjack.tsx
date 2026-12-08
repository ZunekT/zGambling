import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { PlayingCard, cardValueLabel, type Card } from '@/components/games/PlayingCard';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';

type Total = { total: number; soft: boolean };
type R = {
  active: boolean; amount: number; player: Card[]; dealer: (Card | null)[]; playerTotal: Total; dealerTotal: Total; canDouble: boolean; doubled: boolean;
  outcome: string | null; multiplier?: number; payout?: number; balance?: number;
};
const OUTCOME: Record<string, { t: string; tone: 'win' | 'lose' | 'push' }> = {
  blackjack: { t: 'Blackjack', tone: 'win' }, win: { t: 'You win', tone: 'win' }, dealer_bust: { t: 'Dealer busts', tone: 'win' },
  push: { t: 'Push', tone: 'push' }, lose: { t: 'Dealer wins', tone: 'lose' }, bust: { t: 'Bust', tone: 'lose' }, dealer_blackjack: { t: 'Dealer blackjack', tone: 'lose' },
};

function Hand({ cards, total, label, hideTotal }: { cards: (Card | null)[]; total: Total; label: string; hideTotal?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3">
        <span className="label text-paper/40">{label}</span>
        <motion.span key={total.total} initial={{ scale: 0.6 }} animate={{ scale: 1 }} className={cn('num min-w-10 px-2 py-0.5 text-center text-sm font-bold', total.total > 21 ? 'bg-ember text-ink-0' : total.total === 21 ? 'bg-acid text-ink-0' : 'bg-paper/10')}>
          {hideTotal ? `${total.total}+?` : cardValueLabel(total)}
        </motion.span>
      </div>
      <div className="flex h-[158px] items-center">
        {cards.map((c, i) => (
          <div key={i} className="-ml-10 first:ml-0" style={{ zIndex: i }}>
            <PlayingCard card={c} hidden={!c} size="lg" delay={i * 0.12} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Blackjack() {
  const [amount, setAmount] = useBetAmount('blackjack', 1);
  const [show, setShow] = useState(false);
  const round = useRound<R>('blackjack', (r) => {
    setShow(true);
    const o = OUTCOME[r.outcome ?? 'lose'];
    if (o.tone === 'win') {
      sfx.win();
      fx.coins(innerWidth * 0.4, innerHeight * 0.55, r.outcome === 'blackjack' ? 40 : 24, 1);
      useScene.getState().flash('#d4ff3a');
    } else if (o.tone === 'lose') sfx.lose();
  });
  const { state, playing, busy } = round;
  const deal = async () => {
    setShow(false);
    sfx.bet();
    await round.start({ amount });
    sfx.whoosh();
  };
  const act = (a: 'hit' | 'stand' | 'double') => {
    sfx.click();
    round.act(a);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input')) return;
      if (playing && !busy) {
        if (e.key === 'h') act('hit');
        if (e.key === 's') act('stand');
        if (e.key === 'd' && state?.canDouble) act('double');
      } else if (e.code === 'Space' && !busy) {
        e.preventDefault();
        deal();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const o = state && !state.active && state.outcome ? OUTCOME[state.outcome] : null;
  return (
    <GameShell
      id="blackjack"
      info={
        <>
          <p>Beat the dealer's hand without going over 21. Dealer stands on all 17s. Blackjack pays 3:2, wins pay 1:1, ties push.</p>
          <p>Double down on your first two cards to double the stake and take exactly one more card. Keys: H hit · S stand · D double · Space deal.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Stat label="Blackjack" value="3:2" />
            <Stat label="Dealer" value="Stands on 17" />
            <Stat label="On the table" value={state?.active ? fmt(state.amount) : '—'} />
          </div>
          {playing ? (
            <div className="grid grid-cols-3 gap-2">
              <Button size="lg" onClick={() => act('hit')} disabled={busy} label="Hit" />
              <Button size="lg" variant="paper" onClick={() => act('stand')} disabled={busy} label="Stand" />
              <Button size="lg" variant="line" onClick={() => act('double')} disabled={busy || !state?.canDouble} label="Double" />
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={deal} loading={busy} label="Deal" data-cursor="DEAL" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-between py-8">
        <div className="pointer-events-none absolute inset-x-[10%] top-1/2 h-px bg-paper/10" />
        <div className="label pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-ink-1 px-4 text-paper/30">Blackjack pays 3 to 2 · dealer stands on 17</div>
        {state ? (
          <>
            <Hand cards={state.dealer} total={state.dealerTotal} label="Dealer" hideTotal={state.active} />
            <Hand cards={state.player} total={state.playerTotal} label={state.doubled ? 'You · doubled' : 'You'} />
          </>
        ) : (
          <div className="grid flex-1 place-items-center">
            <div className="text-center">
              <div className="display text-7xl text-paper/15">Place a stake</div>
              <div className="label mt-2 text-paper/30">Space to deal</div>
            </div>
          </div>
        )}
        <ResultBand
          show={show && !!o}
          tone={o?.tone ?? 'push'}
          title={o?.t}
          sub={state?.payout ? `+${fmt(state.payout)} coins` : o?.tone === 'push' ? 'stake returned' : 'stake lost'}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
