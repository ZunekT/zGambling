import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/three/state';

/**
 * Two-part cursor: a precise dot + a lagging ring that grows over interactive elements and
 * shows contextual labels (data-cursor="PLAY" etc.). Disabled on touch / reduced motion.
 */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState<'idle' | 'hover' | 'label' | 'down'>('idle');
  const [enabled] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches && !reducedMotion);

  useEffect(() => {
    if (!enabled) return;
    document.documentElement.classList.add('cursor-on');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0, visible = false;
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!visible) {
        visible = true;
        rx = x;
        ry = y;
        dot.current!.style.opacity = '1';
        ring.current!.style.opacity = '1';
      }
    };
    const loop = () => {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    const over = (e: Event) => {
      const t = (e.target as HTMLElement)?.closest?.('[data-cursor], a, button, [role=button], input[type=range], select, label[for]') as HTMLElement | null;
      if (!t || (t as HTMLButtonElement).disabled) {
        setMode('idle');
        setLabel('');
        return;
      }
      const l = t.getAttribute('data-cursor');
      if (l && l !== 'close') {
        setLabel(l);
        setMode('label');
      } else {
        setLabel('');
        setMode('hover');
      }
    };
    const down = () => setMode((m) => (m === 'label' ? m : 'down'));
    const up = (e: PointerEvent) => over(e);
    const leave = () => {
      visible = false;
      if (dot.current) dot.current.style.opacity = '0';
      if (ring.current) ring.current.style.opacity = '0';
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    window.addEventListener('pointerup', up, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(loop);
    return () => {
      document.documentElement.classList.remove('cursor-on');
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [enabled]);

  if (!enabled) return null;
  const size = mode === 'label' ? 84 : mode === 'hover' ? 46 : mode === 'down' ? 18 : 30;
  return (
    <>
      <div ref={ring} className="pointer-events-none fixed left-0 top-0 z-[300] opacity-0" style={{ willChange: 'transform' }}>
        <div
          className="grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition-[width,height,background-color,border-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)]"
          style={{
            width: size,
            height: size,
            border: mode === 'label' ? '0' : '1px solid rgba(236,232,223,.55)',
            background: mode === 'label' ? '#d4ff3a' : mode === 'hover' ? 'rgba(212,255,58,.08)' : 'transparent',
            mixBlendMode: mode === 'label' ? 'normal' : 'difference',
          }}
        >
          {mode === 'label' && <span className="label font-bold text-ink-0">{label}</span>}
        </div>
      </div>
      <div ref={dot} className="pointer-events-none fixed left-0 top-0 z-[301] opacity-0" style={{ willChange: 'transform' }}>
        <div className={`h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper mix-blend-difference transition-opacity ${mode === 'label' ? 'opacity-0' : ''}`} />
      </div>
    </>
  );
}
