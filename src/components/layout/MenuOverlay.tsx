import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ORIGINALS } from '@/lib/games';
import { useStore } from '@/lib/store';
import { sfx } from '@/lib/sound';
import { cn } from '@/lib/utils';
import type { ModelKind } from '@/three/models';

const ObjectView = lazy(() => import('@/three/ObjectView').then((m) => ({ default: m.ObjectView })));

type Item = { to: string; label: string; meta: string; model: ModelKind; i: string };

const ease = [0.76, 0, 0.24, 1] as const;

export function MenuOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useStore((s) => s.user);
  const items: Item[] = [
    { to: '/', label: 'Lobby', meta: 'Start here', model: 'z', i: '00' },
    { to: '/slots', label: 'Slots', meta: '14 machines', model: 'slots', i: 'S' },
    ...ORIGINALS.map((g) => ({ to: g.path, label: g.name, meta: g.max, model: g.model, i: g.index })),
    { to: '/leaderboard', label: 'Ranking', meta: 'Top balances', model: 'chips', i: 'R' },
    ...(user ? [{ to: '/profile', label: 'Profile', meta: 'Seeds & stats', model: 'coinflip' as ModelKind, i: 'P' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin', meta: 'Control room', model: 'chips' as ModelKind, i: 'A' }] : []),
  ];
  const [hover, setHover] = useState(0);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  const cur = items[hover] ?? items[0];
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[55] flex pt-14 md:pt-16" initial="closed" animate="open" exit="closed">
          <motion.div
            variants={{ closed: { clipPath: 'inset(0 0 100% 0)' }, open: { clipPath: 'inset(0 0 0% 0)' } }}
            transition={{ duration: 0.75, ease }}
            className="relative flex h-full w-full flex-col overflow-y-auto border-r border-paper/10 bg-ink-1 lg:w-[60%]"
            data-lenis-prevent
          >
            <div className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(90deg,rgb(236_232_223/0.04)_1px,transparent_1px)] [background-size:calc(100%/6)_100%]" />
            <div className="label flex items-center justify-between border-b border-paper/10 px-5 py-3 text-paper/40 md:px-8">
              <span>(Index) — Everything on the floor</span>
              <span>{items.length} entries</span>
            </div>
            <ul className="relative flex-1">
              {items.map((it, k) => (
                <li key={it.to} className="overflow-hidden border-b border-paper/[.07]">
                  <motion.div
                    variants={{ closed: { y: '100%' }, open: { y: '0%' } }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.18 + k * 0.035 }}
                  >
                    <Link
                      to={it.to}
                      onClick={onClose}
                      onMouseEnter={() => {
                        setHover(k);
                        sfx.hover();
                      }}
                      data-cursor="GO"
                      className="group relative flex items-baseline gap-4 px-5 py-2 md:px-8"
                    >
                      <span className="absolute inset-0 origin-bottom scale-y-0 bg-acid transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-y-100" />
                      <span className="label relative w-8 text-paper/35 transition-colors group-hover:text-ink-0">{it.i}</span>
                      <span
                        className="display relative text-[clamp(2.6rem,6.4vw,5.6rem)] transition-[font-stretch,color,letter-spacing] duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:text-ink-0 group-hover:[font-stretch:100%]"
                      >
                        {it.label}
                      </span>
                      <span className="label relative ml-auto hidden text-paper/40 transition-colors group-hover:text-ink-0 sm:block">{it.meta}</span>
                    </Link>
                  </motion.div>
                </li>
              ))}
            </ul>
            <div className="label flex flex-wrap gap-x-6 gap-y-2 border-t border-paper/10 px-5 py-4 text-paper/35 md:px-8">
              <span>Play money only</span>
              <span>Provably fair · HMAC-SHA256</span>
              <span>18+</span>
            </div>
          </motion.div>
          {/* transparent window into the 3D world with a live preview */}
          <motion.div
            className="relative hidden flex-1 lg:block"
            variants={{ closed: { opacity: 0 }, open: { opacity: 1 } }}
            transition={{ duration: 0.5, delay: 0.2 }}
            onClick={onClose}
          >
            <div className="absolute inset-0 bg-gradient-to-l from-transparent to-ink-0/60" />
            <Suspense fallback={null}>
              <ObjectView kind={cur.model} active className="absolute inset-[8%_6%_22%_6%]" distance={6.2} />
            </Suspense>
            <div className="absolute inset-x-10 bottom-12">
              <div className="label text-paper/40">({cur.i}) Preview</div>
              <AnimatePresence mode="wait">
                <motion.div key={cur.label} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.35 }} className={cn('serif mt-1 text-6xl text-paper')}>
                  {cur.label.toLowerCase()}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
