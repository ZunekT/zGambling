import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { CoinIcon } from './Coins';
import { sfx } from '@/lib/sound';

export function useBetAmount(key: string, initial = 1) {
  const [amount, setAmount] = useState<number>(() => Number(localStorage.getItem(`zg_bet_${key}`)) || initial);
  useEffect(() => {
    localStorage.setItem(`zg_bet_${key}`, String(amount));
  }, [key, amount]);
  return [amount, setAmount] as const;
}

export function Label({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-white/45">
      <span>{children}</span>
      {right && <span className="normal-case tracking-normal text-white/60">{right}</span>}
    </div>
  );
}

export function BetInput({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const balance = useStore((s) => s.user?.balance ?? 0);
  const cfg = useStore((s) => s.config);
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const clampSet = (v: number) => {
    const min = cfg?.minBet ?? 0.1;
    const max = Math.min(cfg?.maxBet ?? 1e9, Math.max(balance, min));
    const n = Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
    onChange(n);
    setText(String(n));
  };
  const btn = 'h-9 min-w-10 rounded-lg bg-white/5 px-2 text-xs font-bold text-white/70 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white active:scale-95 disabled:opacity-40';
  return (
    <div>
      <Label right={`≈ ${fmt(value)}`}>Bet amount</Label>
      <div className={cn('flex items-center gap-1.5 rounded-xl bg-ink-950/70 p-1.5 ring-1 ring-white/10 focus-within:ring-neon-violet/60', disabled && 'opacity-60')}>
        <div className="flex flex-1 items-center gap-2 pl-2">
          <CoinIcon />
          <input
            inputMode="decimal"
            disabled={disabled}
            value={text}
            onChange={(e) => setText(e.target.value.replace(',', '.'))}
            onBlur={() => clampSet(Number(text) || 0)}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            className="w-full bg-transparent font-mono text-lg font-bold tabular outline-none"
          />
        </div>
        <button disabled={disabled} className={btn} onClick={() => { sfx.click(); clampSet(value / 2); }}>½</button>
        <button disabled={disabled} className={btn} onClick={() => { sfx.click(); clampSet(value * 2); }}>2×</button>
        <button disabled={disabled} className={btn} onClick={() => { sfx.click(); clampSet(balance); }}>MAX</button>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {[1, 5, 10, 50, 100].map((v) => (
          <button key={v} disabled={disabled} onClick={() => { sfx.click(); clampSet(v); }} className={cn(btn, 'h-7 min-w-0', value === v && 'bg-neon-violet/30 text-white ring-neon-violet/50')}>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
