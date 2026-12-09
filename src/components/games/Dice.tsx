import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
};

/** Flat-shaded die with a soft bevel; tumbles through random faces while `rolling`. */
export function Die({
  value, size = 72, rolling, held, tone = 'paper', onClick, delay = 0, className,
}: {
  value: number;
  size?: number;
  rolling?: boolean;
  held?: boolean;
  tone?: 'paper' | 'ember' | 'acid' | 'ink';
  onClick?: () => void;
  delay?: number;
  className?: string;
}) {
  const [face, setFace] = useState(value);
  useEffect(() => {
    if (!rolling) {
      setFace(value);
      return;
    }
    const t = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
    return () => clearInterval(t);
  }, [rolling, value]);
  const body = { paper: '#ece8df', ember: '#ff4d2d', acid: '#d4ff3a', ink: '#1a1a1f' }[tone];
  const pip = tone === 'ink' ? '#ece8df' : '#08080a';
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      animate={rolling ? { rotate: [0, 90, 180, 270, 360], y: [0, -18, 0, -10, 0] } : { rotate: 0, y: held ? -10 : 0 }}
      transition={rolling ? { duration: 0.5, repeat: Infinity, ease: 'linear', delay } : { type: 'spring', stiffness: 300, damping: 16, delay }}
      className={cn('relative shrink-0 no-tap', onClick && 'cursor-pointer', className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="drop-shadow-[0_12px_18px_rgba(0,0,0,.55)]">
        <defs>
          <linearGradient id={`dg-${tone}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset=".45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".25" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="92" height="92" rx="18" fill={body} />
        <rect x="4" y="4" width="92" height="92" rx="18" fill={`url(#dg-${tone})`} />
        {PIPS[face]?.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" fill={pip} />)}
        {held && <rect x="2" y="2" width="96" height="96" rx="20" fill="none" stroke="#d4ff3a" strokeWidth="5" />}
      </svg>
    </motion.button>
  );
}
