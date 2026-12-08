import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion } from 'motion/react';
import { onLevelUp, useStore, type LevelUp } from '@/lib/store';
import { levelInfo, tierFor } from '@/lib/levels';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { whenBigWinClear } from './BigWin';

/** Number that counts from `from` to `to` once mounted. */
function Roll({ from, to }: { from: number; to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const c = animate(from, to, { duration: 0.9, delay: 0.45, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => ref.current && (ref.current.textContent = String(Math.round(v)).padStart(2, '0')) });
    return () => c.stop();
  }, [from, to]);
  return <span ref={ref}>{String(from).padStart(2, '0')}</span>;
}

/** Non-blocking level-up stamp that drops in under the top bar. Queued behind big-win overlays. */
export function LevelUpLayer() {
  const [cur, setCur] = useState<(LevelUp & { key: number; from: number }) | null>(null);
  const queue = useRef<LevelUp[]>([]);
  const showing = useRef(false);

  useEffect(() => {
    const next = () => {
      const lu = queue.current.shift();
      if (!lu) {
        showing.current = false;
        return;
      }
      showing.current = true;
      whenBigWinClear(() => {
        setCur({ ...lu, key: Date.now(), from: Math.max(1, lu.level - 1) });
        sfx.bigWin();
        useScene.getState().flash('#d4ff3a');
        fx.coins(innerWidth / 2, 110, 46, 1.2);
        setTimeout(() => {
          setCur(null);
          setTimeout(next, 500);
        }, 3600);
      });
    };
    onLevelUp((lu) => {
      queue.current.push(lu);
      if (!showing.current) next();
    });
  }, []);

  const wagered = useStore((s) => s.user?.totalWagered ?? 0);
  const info = levelInfo(wagered);
  return (
    <AnimatePresence>
      {cur && (
        <motion.div
          key={cur.key}
          className="pointer-events-none fixed inset-x-0 top-16 z-[95] flex justify-center px-3 md:top-20"
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -30, opacity: 0, transition: { duration: 0.35 } }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          <motion.div
            initial={{ clipPath: 'inset(0 50% 0 50%)' }}
            animate={{ clipPath: 'inset(0 0% 0 0%)' }}
            transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
            className="relative flex w-full max-w-[560px] items-stretch overflow-hidden rounded-[4px] bg-acid text-ink-0 shadow-[0_30px_80px_-20px_rgba(212,255,58,.55)]"
          >
            <div className="flex flex-col justify-center border-r border-ink-0/15 px-5 py-3">
              <div className="label opacity-60">Level</div>
              <div className="display text-[64px] leading-[0.85]">
                <Roll from={cur.from} to={cur.level} />
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-center gap-1.5 px-5 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="display text-3xl leading-none">Level up</span>
                <span className="label opacity-70">{tierFor(cur.level)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink-0/15">
                <motion.div className="h-full origin-left bg-ink-0" initial={{ scaleX: 1 }} animate={{ scaleX: [1, 1, 0, info.progress] }} transition={{ duration: 1.6, times: [0, 0.3, 0.32, 1], ease: 'easeOut' }} />
              </div>
              <div className="label flex justify-between opacity-70">
                <span>{cur.reward > 0 ? `+${cur.reward.toLocaleString('en-US')} coins credited` : 'Keep climbing'}</span>
                <span>{info.nextXp.toLocaleString('en-US')} xp next</span>
              </div>
            </div>
            <motion.span className="absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/50 to-transparent" initial={{ x: -120 }} animate={{ x: 700 }} transition={{ duration: 1.1, delay: 0.6, ease: 'easeInOut' }} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
