import NumberFlow from '@number-flow/react';
import { cn } from '@/lib/utils';

export function CoinIcon({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'relative inline-grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_30%,#fff6c9,#ffd34d_40%,#d97706)] text-[10px] font-black text-amber-900 shadow-[0_0_12px_#ffd34d88,inset_0_-2px_0_#b45309]',
        className
      )}
    >
      z
    </span>
  );
}

export function Coins({ value, className, icon = true, decimals = 2 }: { value: number; className?: string; icon?: boolean; decimals?: number }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-mono tabular', className)}>
      {icon && <CoinIcon />}
      <NumberFlow value={value} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />
    </span>
  );
}
