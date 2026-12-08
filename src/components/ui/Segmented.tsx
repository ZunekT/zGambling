import { motion } from 'motion/react';
import { useId } from 'react';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sound';

export function Segmented<T extends string | number>({
  value, onChange, options, disabled, className, size = 'md',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  disabled?: boolean;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const id = useId();
  return (
    <div className={cn('relative flex rounded-xl bg-ink-950/70 p-1 ring-1 ring-white/10', disabled && 'opacity-50', className)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          disabled={disabled}
          onClick={() => {
            sfx.click();
            onChange(o.value);
          }}
          className={cn(
            'relative z-10 flex-1 rounded-lg font-semibold capitalize transition-colors no-tap',
            size === 'sm' ? 'h-8 text-xs' : 'h-9 text-sm',
            value === o.value ? 'text-white' : 'text-white/50 hover:text-white/80'
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={id}
              className="absolute inset-0 -z-10 rounded-lg bg-[linear-gradient(135deg,#ff2bd655,#8b5cf666)] ring-1 ring-white/20 shadow-[0_0_20px_-4px_#ff2bd6]"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}
