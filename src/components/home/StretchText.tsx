import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

/**
 * Display line whose letters widen (variable font-stretch + weight) the closer the cursor gets.
 * Letters also rise in on mount with a masked stagger.
 */
export function StretchText({ text, className, delay = 0, min = 62, max = 118 }: { text: string; className?: string; delay?: number; min?: number; max?: number }) {
  const wrap = useRef<HTMLSpanElement>(null);
  const letters = useRef<HTMLSpanElement[]>([]);
  useEffect(() => {
    const el = wrap.current;
    if (!el || !matchMedia('(pointer: fine)').matches) return;
    let raf = 0, px = -9999, py = -9999, active = false;
    const cur = letters.current.map(() => min);
    const tick = () => {
      let moving = false;
      letters.current.forEach((l, i) => {
        if (!l) return;
        const r = l.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const d = Math.hypot(px - cx, (py - cy) * 1.6);
        const target = active ? min + (max - min) * Math.max(0, 1 - d / 260) ** 1.5 : min;
        cur[i] += (target - cur[i]) * 0.16;
        if (Math.abs(target - cur[i]) > 0.2) moving = true;
        l.style.fontStretch = `${cur[i].toFixed(1)}%`;
        l.style.fontWeight = String(Math.round(780 + (cur[i] - min) * 1.5));
      });
      raf = moving || active ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const enter = () => (active = true);
    const leave = () => {
      active = false;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const zone = el.parentElement ?? el;
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerenter', enter);
    zone.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      zone.removeEventListener('pointermove', move);
      zone.removeEventListener('pointerenter', enter);
      zone.removeEventListener('pointerleave', leave);
    };
  }, [text, min, max]);
  return (
    <span ref={wrap} className={cn('display inline-flex overflow-hidden', className)} aria-label={text}>
      {[...text].map((ch, i) => (
        <motion.span
          key={i}
          ref={(el) => { if (el) letters.current[i] = el; }}
          aria-hidden
          className="inline-block will-change-transform"
          initial={{ y: '110%', rotate: 8 }}
          animate={{ y: '0%', rotate: 0 }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: delay + i * 0.035 }}
          style={{ fontStretch: `${min}%` }}
        >
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      ))}
    </span>
  );
}
