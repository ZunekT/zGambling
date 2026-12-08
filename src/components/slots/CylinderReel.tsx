import { animate, useMotionValue, useMotionValueEvent } from 'motion/react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SlotConfig, SlotSymbol } from '@/lib/slots';
import { SymbolView } from './SymbolView';
import { sfx } from '@/lib/sound';
import { shade } from '@/lib/symbols';

export const FACES = 16;
export const PERSPECTIVE = 1000;
const STEP = 360 / FACES;
const mod = (a: number, n: number) => ((a % n) + n) % n;

export const radiusFor = (cellH: number) => cellH / 2 / Math.tan(Math.PI / FACES);
const rowAngle = (r: number, rows: number) => ((rows - 1) / 2 - r) * STEP;

/** Height of the reel window that frames exactly the visible rows (plus a sliver of the next faces). */
export function windowHeight(rows: number, cellH: number) {
  const g = rowGeometry(rows, cellH);
  return Math.round(2 * (Math.abs(g[0].y) + g[0].h / 2) + cellH * 0.16);
}

/** Projected centre/height of each visible row, so 2D overlays line up with the 3D cylinder. */
export function rowGeometry(rows: number, cellH: number) {
  const R = radiusFor(cellH);
  return Array.from({ length: rows }, (_, r) => {
    const d = (rowAngle(r, rows) * Math.PI) / 180;
    const k = PERSPECTIVE / (PERSPECTIVE + R * (1 - Math.cos(d)));
    return { y: -R * Math.sin(d) * k, h: cellH * Math.cos(d) * k };
  });
}

type Props = {
  cells: string[];
  spinId: number;
  reel: number;
  delay: number;
  duration: number;
  cellH: number;
  cfg: SlotConfig;
  byId: Record<string, SlotSymbol>;
  pool: SlotSymbol[];
};

/**
 * A real cylindrical reel: 16 faces wrapped around a 3D drum. On spin the target symbols are painted
 * onto the faces that will land in the window, then the drum winds up, spins and overshoots into place.
 */
export function CylinderReel({ cells, spinId, reel, delay, duration, cellH, cfg, byId, pool }: Props) {
  const rows = cells.length;
  const phi0 = rows % 2 === 0 ? STEP / 2 : 0;
  const R = radiusFor(cellH);
  const phi = useMotionValue(phi0);
  const drum = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const visibleIdx = (p: number) => Array.from({ length: rows }, (_, r) => mod(Math.round((rowAngle(r, rows) - p) / STEP), FACES));
  const [faces, setFaces] = useState<string[]>(() => {
    const f = Array.from({ length: FACES }, () => pool[Math.floor(Math.random() * pool.length)].id);
    visibleIdx(phi0).forEach((i, r) => (f[i] = cells[r]));
    return f;
  });
  const last = useRef(spinId);

  useMotionValueEvent(phi, 'change', (v) => {
    if (drum.current) drum.current.style.transform = `translateZ(${-R}px) rotateX(${v}deg)`;
  });

  useLayoutEffect(() => {
    if (drum.current) drum.current.style.transform = `translateZ(${-R}px) rotateX(${phi.get()}deg)`;
  }, [R, phi]);

  // cells changed without a new spin (e.g. an expanding wild): repaint the visible faces in place
  const cellsKey = cells.join('|');
  useLayoutEffect(() => {
    if (spinId !== last.current) return;
    const vis = visibleIdx(phi.get());
    setFaces((prev) => {
      if (vis.every((i, r) => prev[i] === cells[r])) return prev;
      const next = prev.slice();
      vis.forEach((i, r) => (next[i] = cells[r]));
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cellsKey]);

  useLayoutEffect(() => {
    if (spinId === last.current) return;
    last.current = spinId;
    const cur = phi.get();
    const nowVis = visibleIdx(cur);
    const k = FACES * (2 + Math.round(duration * 1.5)) + 8;
    const end = cur - k * STEP;
    const target = visibleIdx(end);
    const keep = new Set<number>();
    nowVis.forEach((i) => [i - 1, i, i + 1].forEach((j) => keep.add(mod(j, FACES))));
    setFaces((prev) => {
      const next = prev.map((id, i) => (keep.has(i) ? id : pool[Math.floor(Math.random() * pool.length)].id));
      target.forEach((i, r) => (next[i] = cells[r]));
      return next;
    });
    const w = win.current;
    const blurOn = setTimeout(() => w?.classList.add('zg-blur'), (delay + 0.1) * 1000);
    const blurOff = setTimeout(() => w?.classList.remove('zg-blur'), (delay + duration * 0.8) * 1000);
    const thunk = setTimeout(() => sfx.reelStop(), (delay + duration * 0.86) * 1000);
    const a = animate(phi, [cur, cur + STEP * 0.35, end], {
      duration: duration + 0.12,
      delay,
      times: [0, 0.1, 1],
      ease: [[0.3, 0, 0.6, 1], [0.32, 0, 0.14, 1.035]],
    });
    return () => {
      clearTimeout(blurOn);
      clearTimeout(blurOff);
      clearTimeout(thunk);
      a.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinId]);

  const strip = shade(cfg.theme.to, 0.42);
  return (
    <div ref={win} className="relative overflow-hidden" style={{ height: windowHeight(rows, cellH), perspective: PERSPECTIVE }}>
      <div ref={drum} className="absolute inset-x-0 top-1/2 preserve-3d" style={{ height: 0 }}>
        {faces.map((id, i) => (
          <div
            key={i}
            className="absolute inset-x-0 backface-hidden"
            style={{
              height: cellH,
              top: -cellH / 2,
              transform: `rotateX(${i * STEP}deg) translateZ(${R}px)`,
              background: `linear-gradient(180deg, ${shade(strip, 1.25)} 0%, ${strip} 50%, ${shade(strip, 0.8)} 100%)`,
              borderTop: '1px solid rgba(255,255,255,.035)',
              borderBottom: '1px solid rgba(0,0,0,.4)',
            }}
          >
            <div className="h-full w-full p-[7%]">
              <SymbolView s={byId[id]} size={cellH} cfg={cfg} />
            </div>
          </div>
        ))}
      </div>
      {/* drum shading + glass */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.92) 0%, rgba(0,0,0,.3) 9%, transparent 26%, transparent 74%, rgba(0,0,0,.3) 91%, rgba(0,0,0,.92) 100%)' }} />
      <div className="pointer-events-none absolute inset-x-0 top-[9%] h-[14%] bg-gradient-to-b from-white/[.07] to-transparent" />
      <span className="sr-only">reel {reel + 1}</span>
    </div>
  );
}
