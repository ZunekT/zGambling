import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { useEffect } from 'react';
import { Coins } from './ui/Coins';
import { bigBurst } from '@/lib/fx';
import { sfx } from '@/lib/sound';
import CountUp from './reactbits/CountUp/CountUp';

type S = { win: null | { amount: number; multiplier: number; key: number } };
const useBig = create<S>(() => ({ win: null }));

export function showBigWin(amount: number, multiplier: number) {
  useBig.setState({ win: { amount, multiplier, key: Date.now() } });
}

const tierOf = (m: number) => (m >= 100 ? { label: 'EPIC WIN', c: ['#ff2bd6', '#ffd34d'] } : m >= 25 ? { label: 'MEGA WIN', c: ['#22d3ee', '#a78bfa'] } : { label: 'BIG WIN', c: ['#ffd34d', '#f97316'] });

export function BigWinOverlay() {
  const win = useBig((s) => s.win);
  useEffect(() => {
    if (!win) return;
    sfx.bigWin();
    bigBurst();
    const t = setTimeout(() => useBig.setState({ win: null }), 3800);
    return () => clearTimeout(t);
  }, [win]);
  const tier = win ? tierOf(win.multiplier) : null;
  return (
    <AnimatePresence>
      {win && tier && (
        <motion.div
          key={win.key}
          className="fixed inset-0 z-[90] grid cursor-pointer place-items-center"
          onClick={() => useBig.setState({ win: null })}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.4 } }}
        >
          <div className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm" />
          <motion.div
            className="absolute h-[70vmin] w-[70vmin] rounded-full opacity-60"
            style={{ background: `conic-gradient(from 0deg, ${tier.c[0]}, transparent 10%, ${tier.c[1]} 20%, transparent 30%, ${tier.c[0]} 40%, transparent 50%, ${tier.c[1]} 60%, transparent 70%, ${tier.c[0]} 80%, transparent 90%)`, filter: 'blur(6px)', maskImage: 'radial-gradient(circle, black 20%, transparent 70%)' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          />
          <motion.div
            initial={{ scale: 0.2, rotateX: 80, y: 100 }}
            animate={{ scale: 1, rotateX: 0, y: 0 }}
            exit={{ scale: 1.4, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 180, damping: 12 }}
            style={{ transformPerspective: 800 }}
            className="relative text-center"
          >
            <motion.div
              animate={{ scale: [1, 1.06, 1] }}
              transition={{ duration: 0.8, repeat: Infinity }}
              className="font-display text-6xl font-black italic tracking-tight md:text-8xl"
              style={{
                background: `linear-gradient(180deg, #fff 10%, ${tier.c[0]} 50%, ${tier.c[1]} 90%)`,
                WebkitBackgroundClip: 'text',
                color: 'transparent',
                filter: `drop-shadow(0 0 30px ${tier.c[0]}) drop-shadow(0 8px 0 #0008)`,
              }}
            >
              {tier.label}
            </motion.div>
            <div className="mt-4 flex items-center justify-center gap-3 font-mono text-4xl font-black text-neon-gold md:text-6xl" style={{ filter: 'drop-shadow(0 0 20px #ffd34d88)' }}>
              <span className="text-4xl">🪙</span>
              <CountUp to={win.amount} from={0} duration={2} decimals={2} separator="," trigger="load" />
            </div>
            <div className="mt-2 font-display text-xl font-bold text-white/80">{win.multiplier.toFixed(2)}×</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { Coins };
