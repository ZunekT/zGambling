import { AnimatePresence, animate, motion } from 'motion/react';
import { create } from 'zustand';
import { useEffect, useRef } from 'react';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { fmt } from '@/lib/utils';

type S = { win: null | { amount: number; multiplier: number; game?: string; key: number } };
const useBig = create<S>(() => ({ win: null }));

/** Runs cb once no big-win overlay is on screen (used to queue other celebrations behind it). */
export function whenBigWinClear(cb: () => void) {
  if (!useBig.getState().win) return cb();
  const off = useBig.subscribe((s) => {
    if (!s.win) {
      off();
      setTimeout(cb, 250);
    }
  });
}

export function showBigWin(amount: number, multiplier: number, game?: string) {
  useBig.setState({ win: { amount, multiplier, game, key: Date.now() } });
}

const tierOf = (m: number) =>
  m >= 500 ? { label: 'Legendary', loud: true } : m >= 100 ? { label: 'Epic win', loud: true } : m >= 25 ? { label: 'Mega win', loud: true } : { label: 'Big win', loud: false };

function Amount({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const c = animate(0, to, {
      duration: 2.2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => ref.current && (ref.current.textContent = fmt(v)),
    });
    return () => c.stop();
  }, [to]);
  return <span ref={ref}>0.00</span>;
}

export function BigWinOverlay() {
  const win = useBig((s) => s.win);
  useEffect(() => {
    if (!win) return;
    sfx.bigWin();
    fx.rain(win.multiplier >= 100 ? 200 : 130);
    useScene.getState().flash('#d4ff3a');
    useScene.getState().warp();
    const t = setTimeout(() => useBig.setState({ win: null }), 4200);
    return () => clearTimeout(t);
  }, [win]);
  const tier = win ? tierOf(win.multiplier) : null;
  const N = 7;
  return (
    <AnimatePresence>
      {win && tier && (
        <motion.div key={win.key} className="fixed inset-0 z-[90] overflow-hidden" onClick={() => useBig.setState({ win: null })} initial="in" animate="show" exit="out" data-cursor="CLOSE">
          {Array.from({ length: N }).map((_, i) => (
            <motion.div
              key={i}
              className={tier.loud ? 'absolute top-0 h-full bg-acid' : 'absolute top-0 h-full bg-ink-1/95'}
              style={{ left: `${(i * 100) / N}%`, width: `${100 / N + 0.2}%`, originY: 1 }}
              variants={{
                in: { scaleY: 0 },
                show: { scaleY: 1, transition: { duration: 0.55, ease: [0.76, 0, 0.24, 1], delay: i * 0.03 } },
                out: { scaleY: 0, transition: { duration: 0.45, ease: [0.76, 0, 0.24, 1], delay: i * 0.025 } },
              }}
            />
          ))}
          <motion.div
            className={`relative grid h-full place-items-center px-4 text-center ${tier.loud ? 'text-ink-0' : 'text-paper'}`}
            variants={{ in: { opacity: 0 }, show: { opacity: 1, transition: { delay: 0.3 } }, out: { opacity: 0, transition: { duration: 0.15 } } }}
          >
            <div>
              <div className="label opacity-60">({win.game ?? 'Win'}) — {win.multiplier.toFixed(2)}× your stake</div>
              <div className="relative mt-3">
                {[3, 2, 1].map((k) => (
                  <motion.div
                    key={k}
                    aria-hidden
                    className="display absolute inset-0 text-[clamp(4rem,17vw,15rem)] text-transparent"
                    style={{ WebkitTextStroke: `1px ${tier.loud ? '#08080a' : '#ece8df'}`, opacity: 0.12 * (4 - k) }}
                    variants={{ in: { y: 0 }, show: { y: -k * 18, transition: { delay: 0.5 + k * 0.05, type: 'spring', stiffness: 160, damping: 14 } } }}
                  >
                    {tier.label}
                  </motion.div>
                ))}
                <motion.div
                  className="display relative text-[clamp(4rem,17vw,15rem)]"
                  variants={{ in: { y: '40%', scaleY: 1.6 }, show: { y: 0, scaleY: 1, transition: { delay: 0.35, type: 'spring', stiffness: 200, damping: 13 } } }}
                >
                  {tier.label}
                </motion.div>
              </div>
              <div className="num mt-4 text-[clamp(2.2rem,7vw,5.5rem)] font-semibold tracking-tight">
                <Amount to={win.amount} />
              </div>
              <div className="serif mt-1 text-3xl opacity-80">coins, freshly minted</div>
              <div className="label mt-10 animate-blink opacity-50">Click anywhere to continue</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
