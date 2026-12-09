import { useCallback, useState } from 'react';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

export type Settled = { payout: number; amount: number; balance: number; multiplier: number; betId: number };
export type TapeItem = { id: number; label: string; win: boolean };

export const fmtX = (m: number) => (m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2));

/** Standard win/loss feedback: big-win takeover from 10×, coins + flash on a profit, a thud on a loss. */
export function celebrate(multiplier: number, payout: number, name: string, color = '#d4ff3a') {
  if (multiplier >= 10) showBigWin(payout, multiplier, name);
  else if (multiplier >= 1) {
    sfx.win();
    fx.coins(innerWidth * 0.4, innerHeight * 0.45, Math.min(40, 10 + multiplier * 6), 1);
    useScene.getState().flash(color);
  } else if (multiplier > 0) sfx.click();
  else sfx.lose();
}

/**
 * One-shot game round: debits the stake visually, lets the page animate the server result,
 * then settles the balance, the tape and the feedback. `play` resolves to the net profit (auto-bet friendly).
 */
export function useInstant<R extends Settled>(game: string, name: string, color?: string) {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<R | null>(null);
  const [tape, setTape] = useState<TapeItem[]>([]);
  const play = useCallback(
    async (body: Record<string, unknown>, animate?: (r: R) => Promise<void> | void, path = `/games/${game}`): Promise<number | null> => {
      if (!requireLogin()) return null;
      setBusy(true);
      sfx.bet();
      try {
        const r = await api<R>(path, { body });
        const st = useStore.getState();
        if (st.user) st.setBalance(st.user.balance - r.amount);
        setLast(r);
        await animate?.(r);
        useStore.getState().setBalance(r.balance);
        setTape((t) => [{ id: r.betId, label: `${fmtX(r.multiplier)}×`, win: r.payout > r.amount }, ...t].slice(0, 14));
        celebrate(r.multiplier, r.payout, name, color);
        return r.payout - r.amount;
      } catch {
        return null;
      } finally {
        setBusy(false);
      }
    },
    [game, name, color],
  );
  return { busy, last, setLast, tape, play };
}
