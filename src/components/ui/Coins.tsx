import NumberFlow from '@number-flow/react';
import { cn } from '@/lib/utils';

/** Minimal minted coin glyph. */
export function CoinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn('h-4 w-4 shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient id="zg-coin" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff2cf" />
          <stop offset=".5" stopColor="#e6c27a" />
          <stop offset="1" stopColor="#8f6a2c" />
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="9" fill="url(#zg-coin)" />
      <circle cx="10" cy="10" r="6.6" fill="none" stroke="#5b3d12" strokeOpacity=".55" strokeWidth=".8" />
      <path d="M7.4 7.2h5.3l-5.3 5.6h5.3" fill="none" stroke="#4a300c" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

export function Coins({ value, className, icon = true, decimals = 2 }: { value: number; className?: string; icon?: boolean; decimals?: number }) {
  return (
    <span className={cn('num inline-flex items-center gap-1.5', className)}>
      {icon && <CoinIcon />}
      <NumberFlow value={value} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />
    </span>
  );
}
