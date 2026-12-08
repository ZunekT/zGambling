import { AnimatePresence, motion } from 'motion/react';
import type { SlotConfig, SlotSymbol } from '@/lib/slots';
import { SymbolView } from './SymbolView';
import { shade } from '@/lib/symbols';

export type Cell = { key: string; id: string };

/** Tumbling grid: winners shatter, survivors fall with springs, fresh symbols drop in from above. */
export function ClusterGrid({
  columns, cellH, byId, cfg, highlight, speed, exitMode = 'pop',
}: {
  columns: Cell[][];
  cellH: number;
  byId: Record<string, SlotSymbol>;
  cfg: SlotConfig;
  highlight: Set<string> | null;
  speed: number;
  exitMode?: 'pop' | 'fall';
}) {
  const accent = cfg.theme.accent;
  const tile = shade(cfg.theme.to, 0.4);
  return (
    <div className="flex">
      {columns.map((col, r) => (
        <div key={r} className="relative flex flex-col" style={{ width: cellH, height: col.length * cellH }}>
          <AnimatePresence mode="popLayout" initial={false} custom={exitMode}>
            {col.map((cell, c) => {
              const hit = highlight?.has(`${r}:${c}`);
              const dim = highlight && !hit;
              return (
                <motion.div
                  layout="position"
                  key={cell.key}
                  custom={exitMode}
                  initial={{ y: -cellH * (col.length + 1), rotateX: 50 }}
                  animate={{ y: 0, rotateX: 0, scale: hit ? [1, 1.1, 1] : 1, opacity: dim ? 0.28 : 1 }}
                  variants={{
                    exit: (m: 'pop' | 'fall') =>
                      m === 'fall'
                        ? { y: cellH * (col.length + 1), opacity: 0, transition: { duration: 0.32 * speed, delay: r * 0.03 * speed, ease: 'easeIn' } }
                        : { scale: [1.25, 0], rotate: 30, opacity: 0, transition: { duration: 0.3 * speed } },
                  }}
                  exit="exit"
                  transition={{
                    y: { type: 'spring', stiffness: 420, damping: 27, delay: (r * 0.045 + (col.length - c) * 0.025) * speed },
                    rotateX: { duration: 0.4, delay: (r * 0.045 + (col.length - c) * 0.025) * speed },
                    opacity: { duration: 0.2 },
                    scale: hit ? { duration: 0.6, repeat: Infinity } : { duration: 0.2 },
                    layout: { type: 'spring', stiffness: 420, damping: 30 },
                  }}
                  style={{ height: cellH, width: cellH, transformPerspective: 500 }}
                  className="relative p-[4%]"
                >
                  <div className="absolute inset-[3%] rounded-[3px]" style={{ background: `linear-gradient(180deg, ${shade(tile, 1.3)}, ${tile})`, boxShadow: hit ? `0 0 0 1.5px ${accent}, 0 0 26px ${accent}88` : 'inset 0 1px 0 rgba(255,255,255,.05)' }} />
                  <SymbolView s={byId[cell.id]} size={cellH} cfg={cfg} />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
