import { create } from 'zustand';

/** This browser session's play: every settled bet the API reports, kept in sessionStorage across reloads. */
type Session = {
  startedAt: number;
  bets: number;
  wins: number;
  wagered: number;
  paid: number;
  best: number;
  bestWin: number;
  /** current streak: positive = wins in a row, negative = losses */
  streak: number;
  /** cumulative net after each bet (last 160) */
  curve: number[];
  open: boolean;
};
type S = Session & { record: (d: { amount?: number; payout?: number; multiplier?: number }) => void; reset: () => void; setOpen: (o: boolean) => void };

const KEY = 'zg_session';
const fresh = (): Session => ({ startedAt: Date.now(), bets: 0, wins: 0, wagered: 0, paid: 0, best: 0, bestWin: 0, streak: 0, curve: [], open: false });
function load(): Session {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw), open: false };
  } catch {
    /* private mode */
  }
  return fresh();
}
const save = (s: Session) => {
  try {
    const { open: _open, ...rest } = s;
    void _open;
    sessionStorage.setItem(KEY, JSON.stringify(rest));
  } catch {
    /* quota or private mode */
  }
};

export const useSession = create<S>((set, get) => ({
  ...load(),
  record(d) {
    if (typeof d.amount !== 'number' || typeof d.payout !== 'number') return;
    const s = get();
    const won = d.payout > d.amount;
    const net = s.paid + d.payout - (s.wagered + d.amount);
    const next: Session = {
      ...s,
      bets: s.bets + 1,
      wins: s.wins + (won ? 1 : 0),
      wagered: s.wagered + d.amount,
      paid: s.paid + d.payout,
      best: Math.max(s.best, d.multiplier ?? 0),
      bestWin: Math.max(s.bestWin, d.payout - d.amount),
      streak: won ? (s.streak > 0 ? s.streak + 1 : 1) : s.streak < 0 ? s.streak - 1 : -1,
      curve: [...s.curve, Math.round(net * 100) / 100].slice(-160),
    };
    set(next);
    save(next);
  },
  reset() {
    const next = { ...fresh(), open: get().open };
    set(next);
    save(next);
  },
  setOpen: (open) => set({ open }),
}));
