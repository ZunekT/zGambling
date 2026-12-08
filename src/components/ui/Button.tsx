import { motion, type HTMLMotionProps } from 'motion/react';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type Variant = 'primary' | 'gold' | 'ghost' | 'danger' | 'win' | 'glass';
const styles: Record<Variant, string> = {
  primary:
    'text-white bg-[linear-gradient(135deg,#ff2bd6_0%,#8b5cf6_50%,#22d3ee_100%)] bg-[length:200%_100%] hover:bg-[position:100%_0] shadow-[0_10px_40px_-10px_#ff2bd6aa,inset_0_1px_0_#ffffff55]',
  gold: 'text-ink-950 bg-[linear-gradient(180deg,#fff2b0,#ffd34d_45%,#f59e0b)] shadow-[0_10px_40px_-10px_#ffd34daa,inset_0_1px_0_#ffffffaa]',
  win: 'text-ink-950 bg-[linear-gradient(180deg,#b9ffe0,#3dffa2_45%,#10b981)] shadow-[0_10px_40px_-10px_#3dffa2aa,inset_0_1px_0_#ffffffaa]',
  danger: 'text-white bg-[linear-gradient(180deg,#ff7a9a,#ff3d6e_50%,#be123c)] shadow-[0_10px_40px_-10px_#ff3d6eaa]',
  ghost: 'text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10',
  glass: 'glass text-white hover:border-white/25',
};

export type ButtonProps = HTMLMotionProps<'button'> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' | 'xl'; loading?: boolean };

export function Button({ variant = 'primary', size = 'md', className, children, loading, disabled, onClick, ...rest }: ButtonProps) {
  const sizes = { sm: 'h-9 px-3 text-sm rounded-xl', md: 'h-11 px-5 rounded-xl', lg: 'h-13 px-7 text-lg rounded-2xl', xl: 'h-16 px-8 text-xl rounded-2xl' };
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -2, scale: 1.015 }}
      whileTap={disabled ? undefined : { scale: 0.96, y: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
      disabled={disabled || loading}
      onClick={(e) => {
        sfx.click();
        onClick?.(e);
      }}
      className={cn(
        'relative inline-flex select-none items-center justify-center gap-2 overflow-hidden font-display font-bold tracking-wide no-tap transition-[background-position,background-color,opacity,border-color] duration-500 disabled:cursor-not-allowed disabled:opacity-50',
        styles[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {(variant === 'primary' || variant === 'gold' || variant === 'win') && (
        <span className="pointer-events-none absolute inset-0 shine opacity-60" />
      )}
      <span className={cn('relative z-10 inline-flex items-center gap-2', loading && 'opacity-0')}>{children as React.ReactNode}</span>
      {loading && (
        <span className="absolute inset-0 z-10 grid place-items-center">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
        </span>
      )}
    </motion.button>
  );
}
