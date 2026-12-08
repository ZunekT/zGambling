import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';

/**
 * Shared client for stateful games (start → actions → settle).
 * The server returns { active, ... } and, once settled, { active:false, multiplier, payout, balance }.
 */
export function useRound<T extends { active: boolean; balance?: number; payout?: number; multiplier?: number }>(game: string, onSettled?: (r: T) => void) {
  const [state, setState] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const user = useStore((s) => s.user);
  const setBalance = useStore((s) => s.setBalance);
  const settled = useRef(onSettled);
  settled.current = onSettled;

  useEffect(() => {
    if (!user) return;
    api<T>(`/games/${game}/active`, { silent: true })
      .then((r) => {
        if (r.active) setState(r);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, game]);

  const handle = useCallback((r: T) => {
    setState(r);
    if (typeof r.balance === 'number') setBalance(r.balance);
    if (!r.active) settled.current?.(r);
    return r;
  }, [setBalance]);

  const start = useCallback(
    async (body: Record<string, unknown>) => {
      if (!requireLogin()) return null;
      setBusy(true);
      try {
        return handle(await api<T>(`/games/${game}/start`, { body }));
      } catch {
        return null;
      } finally {
        setBusy(false);
      }
    },
    [game, handle]
  );

  const act = useCallback(
    async (action: string, body: Record<string, unknown> = {}, opts: { silent?: boolean } = {}) => {
      setBusy(true);
      try {
        return handle(await api<T>(`/games/${game}/${action}`, { body, silent: opts.silent }));
      } catch {
        return null;
      } finally {
        setBusy(false);
      }
    },
    [game, handle]
  );

  return { state, setState, busy, start, act, playing: !!state?.active };
}
