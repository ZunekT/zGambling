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

export function Label({ children, right, index }: { children: React.ReactNode; right?: React.ReactNode; index?: string }) {
  return (
    <div className="label mb-2 flex items-center justify-between text-paper/45">
      <span className="flex items-center gap-2">
        {index && <span className="text-paper/25">{index}</span>}
        {children}
      </span>
      {right && <span className="normal-case tracking-normal text-paper/60">{right}</span>}
    </div>
  );
}

const chip = 'label h-8 rounded-[2px] border border-paper/10 bg-paper/[.03] text-paper/60 transition-colors hover:border-paper/40 hover:text-paper disabled:opacity-30';

/** Terminal-style stake input: big mono value, steppers, quick multipliers. */
export function BetInput({ value, onChange, disabled, index = '01' }: { value: number; onChange: (v: number) => void; disabled?: boolean; index?: string }) {
  const balance = useStore((s) => s.user?.balance ?? 0);
  const cfg = useStore((s) => s.config);
  const [text, setText] = useState(value.toFixed(2));
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setText(value.toFixed(2));
  }, [value, focus]);
  const set = (v: number) => {
    const min = cfg?.minBet ?? 0.1;
    const max = Math.min(cfg?.maxBet ?? 1e9, Math.max(balance, min));
    const n = Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
    onChange(n);
    setText(n.toFixed(2));
  };
  return (
    <div>
      <Label index={index} right={<span className="num">bal {fmt(balance)}</span>}>Stake</Label>
      <div className={cn('flex h-14 items-stretch rounded-[3px] border bg-ink-0/70 transition-colors', focus ? 'border-acid/70' : 'border-paper/12', disabled && 'opacity-50')}>
        <button disabled={disabled} onClick={() => { sfx.click(); set(value - (value > 10 ? 1 : 0.1)); }} className="w-11 text-lg text-paper/50 transition hover:bg-paper/5 hover:text-paper disabled:opacity-30">−</button>
        <div className="flex flex-1 items-center justify-center gap-2 border-x border-paper/10 px-2">
          <CoinIcon className="h-[18px] w-[18px]" />
          <input
            inputMode="decimal"
            disabled={disabled}
            value={text}
            onFocus={() => setFocus(true)}
            onChange={(e) => setText(e.target.value.replace(',', '.'))}
            onBlur={() => {
              setFocus(false);
              set(Number(text) || 0);
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            className="num w-full min-w-0 bg-transparent text-center text-xl font-semibold outline-none"
          />
        </div>
        <button disabled={disabled} onClick={() => { sfx.click(); set(value + (value >= 10 ? 1 : 0.1)); }} className="w-11 text-lg text-paper/50 transition hover:bg-paper/5 hover:text-paper disabled:opacity-30">+</button>
      </div>
      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
        <button disabled={disabled} className={chip} onClick={() => { sfx.click(); set(value / 2); }}>½</button>
        <button disabled={disabled} className={chip} onClick={() => { sfx.click(); set(value * 2); }}>2×</button>
        <button disabled={disabled} className={chip} onClick={() => { sfx.click(); set(cfg?.minBet ?? 0.1); }}>Min</button>
        <button disabled={disabled} className={chip} onClick={() => { sfx.click(); set(balance); }}>Max</button>
      </div>
    </div>
  );
}

export function Stat({ label, value, tone, className }: { label: string; value: React.ReactNode; tone?: 'acid' | 'ember' | 'gold'; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between border-b border-paper/[.07] py-2.5 last:border-0', className)}>
      <span className="label text-paper/40">{label}</span>
      <span className={cn('num text-[13px] font-semibold', tone === 'acid' && 'text-acid', tone === 'ember' && 'text-ember', tone === 'gold' && 'text-gold')}>{value}</span>
    </div>
  );
}
