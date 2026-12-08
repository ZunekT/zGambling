import { animate } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SlotSymbol } from '@/lib/slots';
import { SymbolView } from './SymbolView';
import { sfx } from '@/lib/sound';

type Props = {
  cells: string[];
  spinId: number;
  delay: number;
  duration: number;
  cellH: number;
  pool: SlotSymbol[];
  byId: Record<string, SlotSymbol>;
  accent: string;
};

/** A single spinning reel: builds a strip (final, filler…, previous) and slides it down with overshoot + motion blur. */
export function Reel({ cells, spinId, delay, duration, cellH, pool, byId, accent }: Props) {
  const inner = useRef<HTMLDivElement>(null);
  const prevRef = useRef<string[]>(cells);
  const [strip, setStrip] = useState<string[]>(cells);
  const lastSpin = useRef(spinId);

  useLayoutEffect(() => {
    if (spinId === lastSpin.current) {
      setStrip(cells);
      prevRef.current = cells;
      return;
    }
    lastSpin.current = spinId;
    const filler = Array.from({ length: 10 + Math.round(duration * 14) }, () => pool[Math.floor(Math.random() * pool.length)].id);
    const s = [...cells, ...filler, ...prevRef.current];
    prevRef.current = cells;
    setStrip(s);
    const el = inner.current!;
    const from = -(s.length - cells.length) * cellH;
    el.style.transform = `translateY(${from}px)`;
    const a = animate(el, { y: [from, 0] }, { duration, delay, ease: [0.42, 0.0, 0.2, 1.08] });
    const b = animate(el, { filter: ['blur(0px)', 'blur(5px)', 'blur(5px)', 'blur(0px)'] }, { duration, delay, times: [0, 0.15, 0.75, 1] });
    const t = setTimeout(() => sfx.reelStop(), (delay + duration * 0.92) * 1000);
    a.then(() => setStrip(cells));
    return () => {
      a.stop();
      b.stop();
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinId]);

  useEffect(() => {
    if (strip.length === cells.length && inner.current) inner.current.style.transform = 'translateY(0px)';
  }, [strip, cells.length]);

  return (
    <div className="relative overflow-hidden" style={{ height: cells.length * cellH }}>
      <div ref={inner} className="will-change-transform">
        {strip.map((id, i) => (
          <div key={i} style={{ height: cellH }} className="p-[5%]">
            <SymbolView s={byId[id]} size={cellH} accent={accent} />
          </div>
        ))}
      </div>
    </div>
  );
}
