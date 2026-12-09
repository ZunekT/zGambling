import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CATEGORY_LABEL, ORIGINALS, type Category } from '@/lib/games';
import { useSlots } from '@/lib/slots';
import { useStore } from '@/lib/store';
import { sfx } from '@/lib/sound';
import { cn } from '@/lib/utils';
import type { ModelKind } from '@/three/registry';
import { Icon } from '../ui/Icons';

const ObjectView = lazy(() => import('@/three/ObjectView').then((m) => ({ default: m.ObjectView })));

type Preview = { label: string; model: ModelKind; i: string };
type Item = Preview & { to: string; meta: string };

const ease = [0.76, 0, 0.24, 1] as const;
const CATS: Category[] = ['cards', 'table', 'risk', 'instant'];

export function MenuOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useStore((s) => s.user);
  const muted = useStore((s) => s.muted);
  const toggleMute = useStore((s) => s.toggleMute);
  const slots = useSlots();
  const items: Item[] = [
    { to: '/', label: 'Lobby', meta: 'Start here', model: 'z', i: '00' },
    { to: '/games', label: 'All games', meta: `${ORIGINALS.length + (slots?.length ?? 36)} on the floor`, model: 'chips', i: 'G' },
    { to: '/slots', label: 'Slots', meta: `${slots?.length ?? 36} machines`, model: 'slots', i: 'S' },
    { to: '/rewards', label: 'Rewards', meta: 'Rakeback, missions, wheel', model: 'crate', i: 'R+' },
    { to: '/vip', label: 'VIP club', meta: '11 ranks, Bronze to Obsidian', model: 'diamonds', i: 'V' },
    { to: '/leaderboard', label: 'Ranking', meta: 'Top balances & daily race', model: 'cards', i: 'R' },
    ...(user ? [{ to: '/profile', label: 'Profile', meta: 'Level, seeds & stats', model: 'coinflip' as ModelKind, i: 'P' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin', meta: 'Control room', model: 'chips' as ModelKind, i: 'A' }] : []),
  ];
  const [cur, setCur] = useState<Preview>(items[0]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  const hover = (p: Preview) => {
    if (p.label !== cur.label) sfx.hover();
    setCur(p);
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[55] flex pt-14 md:pt-16" initial="closed" animate="open" exit="closed">
          <motion.div
            variants={{ closed: { clipPath: 'inset(0 0 100% 0)' }, open: { clipPath: 'inset(0 0 0% 0)' } }}
            transition={{ duration: 0.75, ease }}
            className="relative flex h-full w-full flex-col overflow-y-auto border-r border-paper/10 bg-ink-1 lg:w-[62%]"
            data-lenis-prevent
          >
            <div className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(90deg,rgb(236_232_223/0.04)_1px,transparent_1px)] [background-size:calc(100%/6)_100%]" />
            <div className="label flex items-center justify-between border-b border-paper/10 px-5 py-3 text-paper/40 md:px-8">
              <span>(Index) Everything on the floor</span>
              <span>{ORIGINALS.length + (slots?.length ?? 24)} games</span>
            </div>
            <ul className="relative">
              {items.map((it, k) => (
                <li key={it.to} className="overflow-hidden border-b border-paper/[.07]">
                  <motion.div variants={{ closed: { y: '100%' }, open: { y: '0%' } }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.18 + k * 0.045 }}>
                    <Link to={it.to} onClick={onClose} onMouseEnter={() => hover(it)} data-cursor="GO" className="group relative flex items-baseline gap-4 px-5 py-1.5 md:px-8">
                      <span className="absolute inset-0 origin-bottom scale-y-0 bg-acid transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-y-100" />
                      <span className="label relative w-8 text-paper/35 transition-colors group-hover:text-ink-0">{it.i}</span>
                      <span className="display relative text-[clamp(2.6rem,6vw,5.2rem)] transition-[font-stretch,color] duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:text-ink-0 group-hover:[font-stretch:100%]">{it.label}</span>
                      <span className="label relative ml-auto hidden text-paper/40 transition-colors group-hover:text-ink-0 sm:block">{it.meta}</span>
                    </Link>
                  </motion.div>
                </li>
              ))}
            </ul>

            <motion.div
              variants={{ closed: { opacity: 0, y: 20 }, open: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.6, delay: 0.45 }}
              className="relative grid flex-1 grid-cols-2 gap-x-6 gap-y-6 px-5 py-6 md:grid-cols-5 md:px-8"
            >
              {CATS.map((c) => (
                <div key={c}>
                  <div className="label mb-2 border-b border-paper/10 pb-1.5 text-paper/35">{CATEGORY_LABEL[c]}</div>
                  <ul className="space-y-0.5">
                    {ORIGINALS.filter((g) => g.cat === c).map((g) => (
                      <li key={g.id}>
                        <Link to={g.path} onClick={onClose} onMouseEnter={() => hover({ label: g.name, model: g.model, i: g.index })} className="group flex items-baseline gap-2 py-0.5">
                          <span className="num w-5 text-[10px] text-paper/25">{g.index}</span>
                          <span className={cn('text-[15px] font-medium text-paper/70 transition-colors group-hover:text-acid', cur.label === g.name && 'text-acid')}>{g.name}</span>
                          {g.tag === 'New' && <span className="h-1 w-1 rounded-full bg-acid" />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="col-span-2 md:col-span-1">
                <div className="label mb-2 border-b border-paper/10 pb-1.5 text-paper/35">Slot machines</div>
                <ul className="columns-2 gap-4 md:columns-1">
                  {(slots ?? []).map((s, i) => (
                    <li key={s.id} className="break-inside-avoid">
                      <Link to={`/slots/${s.id}`} onClick={onClose} onMouseEnter={() => hover({ label: s.name, model: 'slots', i: `S${String(i + 1).padStart(2, '0')}` })} className="group flex items-baseline gap-2 py-0.5">
                        <span className={cn('text-[13px] text-paper/55 transition-colors group-hover:text-acid', cur.label === s.name && 'text-acid')}>{s.name}</span>
                        {s.isNew && <span className="h-1 w-1 rounded-full bg-acid" />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>

            <div className="label flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-paper/10 px-5 py-4 text-paper/35 md:px-8">
              <button onClick={toggleMute} className="flex items-center gap-1.5 text-paper/60 transition hover:text-acid">
                {muted ? <Icon.mute size={13} /> : <Icon.sound size={13} />} Sound {muted ? 'off' : 'on'}
              </button>
              <span>Play money only</span>
              <span>Provably fair · HMAC-SHA256</span>
              <span className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-acid" /> new this season</span>
            </div>
          </motion.div>
          {/* transparent window into the 3D world with a live preview */}
          <motion.div className="relative hidden flex-1 lg:block" variants={{ closed: { opacity: 0 }, open: { opacity: 1 } }} transition={{ duration: 0.5, delay: 0.2 }} onClick={onClose}>
            <div className="absolute inset-0 bg-gradient-to-l from-transparent to-ink-0/60" />
            <Suspense fallback={null}>
              <ObjectView kind={cur.model} active className="absolute inset-[8%_6%_22%_6%]" distance={6.2} />
            </Suspense>
            <div className="absolute inset-x-10 bottom-12">
              <div className="label text-paper/40">({cur.i}) Preview</div>
              <AnimatePresence mode="wait">
                <motion.div key={cur.label} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.35 }} className="serif mt-1 text-6xl text-paper">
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
