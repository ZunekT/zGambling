import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useMemo, useState } from 'react';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

export const CHIP_VALUES = [0.5, 1, 5, 10, 25, 100, 500];
const CHIP_COLORS: Record<string, [string, string]> = {
  '0.5': ['#3a3a44', '#ece8df'], '1': ['#ece8df', '#141417'], '5': ['#ff4d2d', '#ece8df'], '10': ['#7fd6ff', '#08080a'],
  '25': ['#d4ff3a', '#08080a'], '100': ['#141417', '#d4ff3a'], '500': ['#e6c27a', '#08080a'],
};
const colorFor = (v: number) => CHIP_COLORS[String(v)] ?? (v >= 500 ? CHIP_COLORS['500'] : v >= 100 ? CHIP_COLORS['100'] : v >= 25 ? CHIP_COLORS['25'] : v >= 5 ? CHIP_COLORS['5'] : CHIP_COLORS['1']);
const short = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v));

export function Chip({ value, size = 34, className }: { value: number; size?: number; className?: string }) {
  const [base, ink] = colorFor(value);
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={cn('drop-shadow-[0_4px_6px_rgba(0,0,0,.6)]', className)}>
      <circle cx="20" cy="20" r="19" fill={base} />
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x="18" y="1" width="4" height="6" fill={ink} opacity=".85" transform={`rotate(${i * 45} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="12" fill="none" stroke={ink} strokeOpacity=".5" strokeDasharray="2 2" />
      <text x="20" y="24" textAnchor="middle" fontSize={short(value).length > 2 ? 9 : 11} fontWeight={800} fill={ink} fontFamily="Martian Mono Variable">{short(value)}</text>
    </svg>
  );
}

export function useChipBets(initialChip = 1) {
  const [chip, setChip] = useState(initialChip);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<{ key: string; amount: number }[]>([]);
  const place = useCallback(
    (key: string) => {
      sfx.click();
      setBets((b) => ({ ...b, [key]: Math.round(((b[key] ?? 0) + chip) * 100) / 100 }));
      setHistory((h) => [...h, { key, amount: chip }]);
    },
    [chip]
  );
  const undo = useCallback(() => {
    setHistory((h) => {
      const last = h[h.length - 1];
      if (!last) return h;
      setBets((b) => {
        const v = Math.round(((b[last.key] ?? 0) - last.amount) * 100) / 100;
        const n = { ...b };
        if (v <= 0) delete n[last.key];
        else n[last.key] = v;
        return n;
      });
      return h.slice(0, -1);
    });
  }, []);
  const clear = useCallback(() => {
    setBets({});
    setHistory([]);
  }, []);
  const double = useCallback(() => {
    setBets((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v * 200) / 100])));
  }, []);
  const total = useMemo(() => Math.round(Object.values(bets).reduce((s, v) => s + v, 0) * 100) / 100, [bets]);
  return { chip, setChip, bets, setBets, place, undo, clear, double, total };
}

export function ChipRack({ chip, setChip, disabled }: { chip: number; setChip: (v: number) => void; disabled?: boolean }) {
  return (
    <div className={cn('flex flex-wrap gap-1.5', disabled && 'pointer-events-none opacity-40')}>
      {CHIP_VALUES.map((v) => (
        <motion.button
          key={v}
          whileHover={{ y: -4 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            sfx.click();
            setChip(v);
          }}
          className={cn('rounded-full transition', chip === v ? 'ring-2 ring-acid ring-offset-2 ring-offset-ink-1' : 'opacity-70 hover:opacity-100')}
        >
          <Chip value={v} size={36} />
        </motion.button>
      ))}
    </div>
  );
}

/** A clickable betting area that shows its stacked chips and lights up when it wins. */
export function BetSpot({
  id, bets, place, label, sub, className, win, disabled, children,
}: {
  id: string;
  bets: Record<string, number>;
  place: (k: string) => void;
  label?: React.ReactNode;
  sub?: React.ReactNode;
  className?: string;
  win?: boolean;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  const amount = bets[id] ?? 0;
  return (
    <button
      disabled={disabled}
      onClick={() => place(id)}
      data-cursor="BET"
      className={cn(
        'group relative overflow-hidden border text-left transition-colors no-tap',
        win ? 'border-acid bg-acid/15' : 'border-paper/12 hover:border-paper/40 hover:bg-paper/[.04]',
        className
      )}
    >
      {children ?? (
        <div className="p-3">
          <div className="display text-3xl">{label}</div>
          {sub && <div className="label mt-1 text-paper/45">{sub}</div>}
        </div>
      )}
      <AnimatePresence>
        {amount > 0 && (
          <motion.div
            key="chip"
            initial={{ y: -30, scale: 0.4, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
            className="pointer-events-none absolute right-1.5 top-1.5 flex flex-col items-center"
          >
            <Chip value={amount} size={30} />
            <span className="num mt-0.5 bg-ink-0/80 px-1 text-[10px]">{fmt(amount)}</span>
          </motion.div>
        )}
      </AnimatePresence>
      {win && <motion.div className="pointer-events-none absolute inset-0 bg-acid/20" animate={{ opacity: [0.2, 0.7, 0.2] }} transition={{ duration: 0.8, repeat: Infinity }} />}
    </button>
  );
}

export function ChipControls({ undo, clear, double, total, disabled }: { undo: () => void; clear: () => void; double: () => void; total: number; disabled?: boolean }) {
  const b = 'label h-9 flex-1 rounded-[2px] border border-paper/12 text-paper/60 transition hover:border-paper/40 hover:text-paper disabled:opacity-30';
  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        <button disabled={disabled} className={b} onClick={undo}>Undo</button>
        <button disabled={disabled} className={b} onClick={double}>2×</button>
        <button disabled={disabled} className={b} onClick={clear}>Clear</button>
      </div>
      <div className="flex items-center justify-between border-y border-paper/10 py-2.5">
        <span className="label text-paper/40">Total stake</span>
        <span className="num text-lg font-semibold">{fmt(total)}</span>
      </div>
    </div>
  );
}
