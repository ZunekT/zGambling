import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useSlots, type SlotConfig } from '@/lib/slots';
import { SlotPoster } from '@/components/slots/SlotPoster';
import { SlotRing } from '@/components/home/SlotRing';
import { Segmented } from '@/components/ui/Segmented';
import { Icon } from '@/components/ui/Icons';
import { StretchText } from '@/components/home/StretchText';
import { Footer } from '@/components/layout/Footer';

function TiltPoster({ s, i }: { s: SlotConfig; i: number }) {
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [10, -10]), { stiffness: 200, damping: 16 });
  const ry = useSpring(useTransform(mx, [0, 1], [-12, 12]), { stiffness: 200, damping: 16 });
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 60, rotateX: 35 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: (i % 5) * 0.05 }}
      style={{ transformPerspective: 900 }}
    >
      <Link
        to={`/slots/${s.id}`}
        data-cursor="PLAY"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          mx.set((e.clientX - r.left) / r.width);
          my.set((e.clientY - r.top) / r.height);
        }}
        onPointerLeave={() => {
          mx.set(0.5);
          my.set(0.5);
        }}
        className="group block"
      >
        <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }} className="relative transition-[filter] duration-500 group-hover:brightness-110">
          <SlotPoster s={s} index={i} />
          <div className="pointer-events-none absolute inset-0 border border-acid/0 transition-colors duration-500 group-hover:border-acid/80" />
        </motion.div>
      </Link>
    </motion.div>
  );
}

export default function SlotsLobby() {
  const slots = useSlots();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'all' | 'new' | 'buy' | 'lines' | 'ways' | 'cluster' | 'adjacent'>('all');
  const [view, setView] = useState<'wall' | 'grid'>('grid');
  const list = useMemo(
    () => (slots ?? []).filter((s) => (mode === 'all' || (mode === 'new' ? s.isNew : mode === 'buy' ? !!s.buyCost : s.mode === mode)) && s.name.toLowerCase().includes(q.toLowerCase())),
    [slots, q, mode],
  );
  const indexOf = (id: string) => (slots ?? []).findIndex((s) => s.id === id);
  return (
    <div>
      <section className="mx-auto max-w-[1680px] px-4 pt-8 md:px-8">
        <div className="label flex justify-between text-paper/40">
          <span>(03) Slot machines</span>
          <span>{slots?.length ?? 36} cabinets · {slots?.filter((s) => s.buyCost).length ?? 32} with bonus buy · RTP ≈ 96.5%</span>
        </div>
        <div className="mt-6 grid items-end gap-6 lg:grid-cols-12">
          <h1 className="text-[clamp(4.5rem,14vw,13rem)] leading-[0.82] lg:col-span-8">
            <StretchText text="Pull the" delay={0.3} />
            <br />
            <StretchText text="lever." delay={0.55} />
          </h1>
          <p className="serif text-2xl leading-tight text-paper/70 lg:col-span-4 lg:pb-6">
            Lines that pay both ways, 243 and 1024 ways, pay-anywhere tumbles and connected clusters. Mystery symbols, walking, sticky and expanding wilds, climbing free-spin multipliers — and a bonus buy when you can't wait.
          </p>
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-3 border-y border-paper/10 py-3">
          <div className="flex h-10 min-w-[220px] flex-1 items-center gap-2 border-b border-paper/15 focus-within:border-acid md:max-w-xs">
            <Icon.search size={16} className="text-paper/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search machines" className="w-full bg-transparent text-sm outline-none placeholder:text-paper/30" />
          </div>
          <Segmented className="w-full md:w-[640px]" value={mode} onChange={setMode} options={[{ value: 'all', label: 'All' }, { value: 'new', label: 'New' }, { value: 'buy', label: 'Buy' }, { value: 'lines', label: 'Lines' }, { value: 'ways', label: 'Ways' }, { value: 'cluster', label: 'Anywhere' }, { value: 'adjacent', label: 'Clusters' }]} />
          <div className="flex-1" />
          <Segmented className="w-44" value={view} onChange={setView} options={[{ value: 'grid', label: 'Grid' }, { value: 'wall', label: '3D ring' }]} />
        </div>
      </section>

      <AnimatePresence mode="wait">
        {view === 'wall' ? (
          <motion.div key="wall" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-6">
            {list.length > 2 && <SlotRing slots={list} height={640} />}
            <p className="label mt-2 text-center text-paper/35">Drag to spin · click a cabinet to play</p>
          </motion.div>
        ) : (
          <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto mt-8 grid max-w-[1680px] grid-cols-2 gap-3 px-4 sm:grid-cols-3 md:px-8 lg:grid-cols-4 xl:grid-cols-5">
            <AnimatePresence>
              {list.map((s) => (
                <TiltPoster key={s.id} s={s} i={indexOf(s.id)} />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
      {list.length === 0 && <p className="label py-20 text-center text-paper/35">No machine matches that.</p>}
      <Footer />
    </div>
  );
}
