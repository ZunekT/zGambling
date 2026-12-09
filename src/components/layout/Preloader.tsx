import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ORIGINALS } from '@/lib/games';
import { ZMark } from './Logo';

const SEEN = 'zg_intro_seen';
const WORDS = ['shuffling', 'seeding', 'hashing', 'dealing', 'spinning up'];

/**
 * First visit of a browser session: a short curtain while fonts and the 3D world warm up.
 * The counter eases towards 100 on its own and only finishes once `ready` is true.
 */
export function Preloader({ ready }: { ready: boolean }) {
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(SEEN) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });
  const [n, setN] = useState(0);
  const readyRef = useRef(ready);
  readyRef.current = ready;
  useEffect(() => {
    if (!show) return;
    const t0 = performance.now();
    let cur = 0;
    let raf = 0;
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      // eases towards ~88 on its own, then sprints to 100 once everything is ready (and at least 1.1 s have passed)
      cur = readyRef.current && t > 1.1 ? Math.min(100, cur + 3.2) : Math.max(cur, 88 * (1 - Math.exp(-t * 1.6)));
      setN(cur);
      if (cur < 100) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [show]);
  useEffect(() => {
    if (show && n >= 100) {
      const t = setTimeout(() => {
        setShow(false);
        try {
          sessionStorage.setItem(SEEN, '1');
        } catch {
          /* private mode */
        }
      }, 260);
      return () => clearTimeout(t);
    }
  }, [show, n]);
  const word = WORDS[Math.min(WORDS.length - 1, Math.floor(n / 21))];
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[400] flex flex-col justify-between bg-ink-0 p-5 md:p-8"
          initial={{ clipPath: 'inset(0 0 0% 0)' }}
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        >
          <div className="label flex justify-between text-paper/40">
            <span>(00) House of chance</span>
            <span>Play money only</span>
          </div>
          <div className="flex flex-col items-center gap-6">
            <motion.div initial={{ scale: 0.6, rotate: -90, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 14 }}>
              <ZMark size={72} />
            </motion.div>
            <div className="display overflow-hidden text-[clamp(3rem,9vw,7rem)] leading-none">
              <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ delay: 0.15, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
                z<span className="text-paper/40">gambling</span>
              </motion.div>
            </div>
            <div className="label text-paper/45">
              {ORIGINALS.length} originals · slots · one ledger
            </div>
          </div>
          <div>
            <div className="flex items-end justify-between">
              <span className="label text-paper/45">{word}…</span>
              <span className="num text-[clamp(3rem,8vw,6rem)] font-semibold leading-none tabular-nums">{String(Math.floor(n)).padStart(3, '0')}</span>
            </div>
            <div className="mt-3 h-px w-full bg-paper/10">
              <div className="h-full bg-acid" style={{ width: `${n}%` }} />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
