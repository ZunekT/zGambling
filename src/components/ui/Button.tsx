import { forwardRef, useRef } from 'react';
import { motion, useMotionValue, useSpring, type HTMLMotionProps } from 'motion/react';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { RollText } from './RollText';

type Variant = 'acid' | 'paper' | 'ember' | 'ghost' | 'line';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const variants: Record<Variant, { base: string; sweep: string; text: string }> = {
  acid: { base: 'bg-acid text-ink-0', sweep: 'bg-paper', text: 'text-ink-0' },
  paper: { base: 'bg-paper text-ink-0', sweep: 'bg-acid', text: 'text-ink-0' },
  ember: { base: 'bg-ember text-ink-0', sweep: 'bg-paper', text: 'text-ink-0' },
  ghost: { base: 'bg-paper/[.04] text-paper hair', sweep: 'bg-paper', text: 'group-hover:text-ink-0' },
  line: { base: 'bg-transparent text-paper border border-paper/25', sweep: 'bg-acid', text: 'group-hover:text-ink-0' },
};
const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[10px]',
  md: 'h-11 px-5 text-[11px]',
  lg: 'h-14 px-7 text-[12px]',
  xl: 'h-16 px-8',
};

export type ButtonProps = Omit<HTMLMotionProps<'button'>, 'children'> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  label?: string;
  children?: React.ReactNode;
  magnetic?: boolean;
  big?: boolean;
};

/** Sharp, studio-style button: fill sweep from below + letter roll + optional magnetic pull. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'acid', size = 'md', className, children, label, loading, disabled, onClick, magnetic, big, ...rest },
  fref
) {
  const v = variants[variant];
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 260, damping: 18 });
  const y = useSpring(my, { stiffness: 260, damping: 18 });
  const local = useRef<HTMLButtonElement | null>(null);
  const isText = typeof (label ?? children) === 'string';
  const text = (label ?? children) as string;
  return (
    <motion.button
      ref={(el) => {
        local.current = el;
        if (typeof fref === 'function') fref(el);
        else if (fref) fref.current = el;
      }}
      style={magnetic ? { x, y } : undefined}
      onPointerMove={(e) => {
        if (!magnetic || !local.current) return;
        const r = local.current.getBoundingClientRect();
        mx.set((e.clientX - r.left - r.width / 2) * 0.25);
        my.set((e.clientY - r.top - r.height / 2) * 0.35);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      disabled={disabled || loading}
      onClick={(e) => {
        sfx.click();
        onClick?.(e);
      }}
      className={cn(
        'group relative isolate inline-flex select-none items-center justify-center gap-2 overflow-hidden rounded-[3px] no-tap',
        big || size === 'xl' ? 'display text-[26px] tracking-[0.01em]' : 'font-mono font-semibold uppercase tracking-[0.08em] [font-stretch:87.5%]',
        'transition-[opacity,color] duration-300 disabled:cursor-not-allowed disabled:opacity-40',
        v.base,
        sizes[size],
        className
      )}
      {...rest}
    >
      <span className={cn('absolute inset-0 -z-10 translate-y-[101%] transition-transform duration-[600ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:translate-y-0 group-disabled:translate-y-[101%]', v.sweep)} />
      <span className={cn('relative inline-flex items-center gap-2 transition-colors duration-300', v.text, loading && 'opacity-0')}>
        {isText ? <RollText text={text} /> : children}
      </span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="h-1.5 w-1.5 bg-current" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
            ))}
          </span>
        </span>
      )}
    </motion.button>
  );
});
