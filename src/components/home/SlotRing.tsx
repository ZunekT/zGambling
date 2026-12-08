import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SlotConfig } from '@/lib/slots';
import { SlotPoster } from '../slots/SlotPoster';
import { input } from '@/three/state';

/** Draggable 3D carousel of machine covers (pure CSS 3D, driven by one RAF loop). */
export function SlotRing({ slots, height = 560 }: { slots: SlotConfig[]; height?: number }) {
  const ring = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLAnchorElement[]>([]);
  const nav = useNavigate();
  const st = useRef({ angle: 0, vel: 0, drag: false, lastX: 0, moved: 0, w: 250 });
  const n = slots.length;
  const step = 360 / Math.max(1, n);

  useEffect(() => {
    const s = st.current;
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = window.innerWidth < 768 ? 170 : 250;
      s.w = w;
      const radius = (w / 2 / Math.tan(Math.PI / n)) * 1.22;
      if (!s.drag) {
        s.angle += (s.vel + 7) * dt;
        s.vel *= Math.pow(0.04, dt);
      }
      const el = ring.current;
      if (el) el.style.transform = `translateZ(${-radius}px) rotateX(${-6 + input.ny * 4}deg) rotateY(${s.angle}deg)`;
      cards.current.forEach((c, i) => {
        if (!c) return;
        const a = ((i * step + s.angle) * Math.PI) / 180;
        const facing = Math.cos(a);
        c.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px)`;
        c.style.width = `${w}px`;
        c.style.marginLeft = `${-w / 2}px`;
        c.style.marginTop = `${(-w * 4) / 3 / 2}px`;
        c.style.filter = `brightness(${0.35 + 0.65 * Math.max(0, facing)})`;
        c.style.zIndex = String(Math.round(facing * 100) + 100);
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [n, step]);

  return (
    <div
      className="relative select-none overflow-hidden"
      style={{ height, perspective: 1600, touchAction: 'pan-y' }}
      data-cursor="DRAG"
      onPointerDown={(e) => {
        const s = st.current;
        s.drag = true;
        s.lastX = e.clientX;
        s.moved = 0;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const s = st.current;
        if (!s.drag) return;
        const dx = e.clientX - s.lastX;
        s.lastX = e.clientX;
        s.moved += Math.abs(dx);
        s.angle += dx * 0.22;
        s.vel = dx * 14;
      }}
      onPointerUp={(e) => {
        const s = st.current;
        s.drag = false;
        if (s.moved < 6) {
          const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => (x as HTMLElement).dataset?.slot) as HTMLElement | undefined;
          if (el?.dataset.slot) nav(`/slots/${el.dataset.slot}`);
        }
      }}
    >
      <div ref={ring} className="absolute left-1/2 top-1/2 preserve-3d">
        {slots.map((s, i) => (
          <a
            key={s.id}
            ref={(el) => { if (el) cards.current[i] = el; }}
            data-slot={s.id}
            className="absolute left-0 top-0 block backface-hidden will-change-transform"
            onClick={(e) => e.preventDefault()}
            href={`/slots/${s.id}`}
          >
            <SlotPoster s={s} index={i} className="pointer-events-none" />
          </a>
        ))}
      </div>
    </div>
  );
}
