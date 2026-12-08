import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useRef } from 'react';
import { cn } from '@/lib/utils';

/** 3D tilt with moving glare. */
export function TiltCard({ children, className, max = 14, glare = true, scale = 1.03 }: { children: React.ReactNode; className?: string; max?: number; glare?: boolean; scale?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const cfg = { stiffness: 220, damping: 18 };
  const rx = useSpring(useTransform(py, [0, 1], [max, -max]), cfg);
  const ry = useSpring(useTransform(px, [0, 1], [-max, max]), cfg);
  const s = useSpring(1, cfg);
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const bg = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,.28), transparent 55%)`;
  return (
    <motion.div
      ref={ref}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
      }}
      onPointerEnter={() => s.set(scale)}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
        s.set(1);
      }}
      style={{ rotateX: rx, rotateY: ry, scale: s, transformPerspective: 900 }}
      className={cn('relative preserve-3d will-change-transform', className)}
    >
      {children}
      {glare && <motion.div className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-overlay" style={{ background: bg }} />}
    </motion.div>
  );
}
