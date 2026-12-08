import { AnimatePresence, motion } from 'motion/react';
import type { SlotSymbol } from '@/lib/slots';
import { SymbolView } from './SymbolView';

export type Cell = { key: string; id: string };

/** Tumbling grid: columns of keyed cells. Removed cells explode, survivors fall, new ones drop in. */
export function ClusterGrid({
  columns, cellH, byId, accent, highlight, speed, exitMode = 'pop',
}: {
  exitMode?: 'pop' | 'fall';
  columns: Cell[][];
  cellH: number;
  byId: Record<string, SlotSymbol>;
  accent: string;
  highlight: Set<string> | null;
  speed: number;
}) {
  return (
    <div className="flex">
      {columns.map((col, r) => (
        <div key={r} className="relative flex flex-col overflow-visible" style={{ width: cellH, height: col.length * cellH }}>
          <AnimatePresence mode="popLayout" initial={false} custom={exitMode}>
            {col.map((cell, c) => {
              const hit = highlight?.has(`${r}:${c}`);
              const dim = highlight && !hit;
              return (
                <motion.div
                  layout="position"
                  key={cell.key}
                  initial={{ y: -cellH * (col.length + 1), opacity: 0 }}
                  animate={{ y: 0, opacity: 1, scale: hit ? [1, 1.15, 1] : 1, filter: dim ? 'brightness(.35) saturate(.4)' : 'brightness(1) saturate(1)' }}
                  custom={exitMode}
                  variants={{
                    exit: (m: 'pop' | 'fall') =>
                      m === 'fall'
                        ? { y: cellH * (col.length + 1), opacity: 0, transition: { duration: 0.35 * speed, delay: r * 0.03 * speed, ease: 'easeIn' } }
                        : { scale: [1.25, 0], rotate: 45, opacity: 0, filter: 'brightness(3)', transition: { duration: 0.3 * speed } },
                  }}
                  exit="exit"
                  transition={{
                    y: { type: 'spring', stiffness: 420, damping: 26, delay: (r * 0.045 + (col.length - c) * 0.025) * speed },
                    opacity: { duration: 0.15 },
                    scale: hit ? { duration: 0.6, repeat: Infinity } : { duration: 0.2 },
                    layout: { type: 'spring', stiffness: 420, damping: 30 },
                  }}
                  style={{ height: cellH, width: cellH }}
                  className="relative p-[5%]"
                >
                  {hit && <div className="absolute inset-[4%] rounded-[22%]" style={{ boxShadow: `0 0 0 2px ${accent}, 0 0 24px ${accent}`, background: `${accent}22` }} />}
                  <SymbolView s={byId[cell.id]} size={cellH} accent={accent} />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
