import { useEffect, useState } from 'react';
import { useLive, type LiveBet } from '@/lib/live';
import { gameLabel } from '@/lib/games';
import { fmt, fmtMult } from '@/lib/utils';

/** Bottom stock-ticker of real bets. Content refreshes in batches so the marquee never jumps mid-run. */
export function Ticker() {
  const bets = useLive((s) => s.bets);
  const [shown, setShown] = useState<LiveBet[]>([]);
  useEffect(() => {
    if (!shown.length && bets.length) setShown(bets.slice(0, 18));
    const t = setInterval(() => setShown(useLive.getState().bets.slice(0, 18)), 24000);
    return () => clearInterval(t);
  }, [bets, shown.length]);
  const row = shown.length
    ? shown
    : ([{ id: -1, user: 'house', game: 'coinflip', amount: 0, multiplier: 0, payout: 0, time: 0 }] as LiveBet[]);
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 hidden h-8 items-center border-t border-paper/10 bg-ink-0/85 backdrop-blur-md lg:flex">
      <div className="label flex h-full shrink-0 items-center gap-2 border-r border-paper/10 bg-ink-0 px-4 text-acid">
        <span className="h-1.5 w-1.5 animate-blink rounded-full bg-acid" /> Live
      </div>
      <div className="relative flex-1 overflow-hidden">
        <div className="flex w-max animate-marquee whitespace-nowrap [animation-duration:70s]">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex">
              {row.map((b, i) => {
                const win = b.payout > b.amount;
                return (
                  <span key={`${dup}-${b.id}-${i}`} className="label flex items-center gap-2 px-5 text-paper/50">
                    {b.id === -1 ? (
                      <span>Waiting for the first bet of the night…</span>
                    ) : (
                      <>
                        <span className="text-paper/80">{gameLabel(b.game)}</span>
                        <span>{b.user}</span>
                        <span className={win ? 'text-acid' : 'text-paper/40'}>{fmtMult(b.multiplier)}</span>
                        <span className={win ? 'text-acid' : 'text-ember/80'}>{win ? '▲ +' : '▼ '}{fmt(b.payout - b.amount)}</span>
                      </>
                    )}
                    <span className="text-paper/15">/</span>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
