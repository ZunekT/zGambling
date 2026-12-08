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
    <div className={cn('relative flex rounded-[3px] border border-paper/10 bg-ink-0/60 p-[3px]', disabled && 'pointer-events-none opacity-40', className)}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={String(o.value)}
            disabled={disabled}
            onClick={() => {
              sfx.click();
              onChange(o.value);
            }}
            className={cn('label relative z-10 flex-1 rounded-[2px] font-semibold transition-colors duration-300 no-tap', size === 'sm' ? 'h-7' : 'h-9', on ? 'text-ink-0' : 'text-paper/50 hover:text-paper')}
          >
            {on && <motion.span layoutId={id} className="absolute inset-0 -z-10 rounded-[2px] bg-paper" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
