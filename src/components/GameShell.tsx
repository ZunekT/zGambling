import { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, Info } from 'lucide-react';
import { LiveFeed } from './LiveFeed';
import { Modal } from './ui/Modal';
import { FairnessPanel } from './FairnessPanel';
import { useStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import ShinyText from './reactbits/ShinyText/ShinyText';

export function GameShell({
  id, title, emoji, from, to, controls, children, info, stageClass,
}: {
  id: string;
  title: string;
  emoji: string;
  from: string;
  to: string;
  controls: React.ReactNode;
  children: React.ReactNode;
  info?: React.ReactNode;
  stageClass?: string;
}) {
  const [fairOpen, setFairOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const disabled = useStore((s) => s.config?.disabledGames.includes(id));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <motion.div
          initial={{ rotateY: -180, scale: 0.5 }}
          animate={{ rotateY: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 160, damping: 14 }}
          className="grid h-14 w-14 place-items-center rounded-2xl text-3xl shadow-lg"
          style={{ background: `linear-gradient(135deg, ${from}, ${to})`, boxShadow: `0 10px 40px -10px ${from}`, transformPerspective: 600 }}
        >
          {emoji}
        </motion.div>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">
            <ShinyText text={title} color="#ffffff" shineColor={from} speed={3} />
          </h1>
          <p className="text-sm text-white/45">zGambling Original · Provably fair · 99% RTP</p>
        </div>
        <div className="flex gap-2">
          {info && (
            <button onClick={() => setInfoOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-white/5 px-3 text-sm font-semibold text-white/70 ring-1 ring-white/10 hover:text-white">
              <Info size={16} /> Rules
            </button>
          )}
          <button onClick={() => setFairOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-win/10 px-3 text-sm font-semibold text-win ring-1 ring-win/30 hover:bg-win/20">
            <ShieldCheck size={16} /> Fairness
          </button>
        </div>
      </div>

      {disabled && <div className="rounded-2xl bg-neon-red/10 p-4 text-sm font-semibold text-neon-red ring-1 ring-neon-red/30">This game is temporarily disabled by the admins.</div>}

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="glass order-2 h-fit space-y-4 rounded-3xl p-5 lg:order-1"
        >
          {controls}
        </motion.div>
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.05 }}
          className={cn('relative order-1 min-h-[460px] overflow-hidden rounded-3xl ring-1 ring-white/10 lg:order-2', stageClass)}
          style={{ background: `radial-gradient(ellipse at 50% 0%, ${from}22, transparent 60%), radial-gradient(ellipse at 50% 120%, ${to}22, transparent 60%), #0a0717cc` }}
        >
          {children}
        </motion.div>
      </div>
      <LiveFeed limit={8} />

      <Modal open={fairOpen} onClose={() => setFairOpen(false)} title="Provably fair" className="max-w-lg">
        <FairnessPanel />
      </Modal>
      {info && (
        <Modal open={infoOpen} onClose={() => setInfoOpen(false)} title={`${title} — rules`} className="max-w-lg">
          <div className="space-y-3 text-sm leading-relaxed text-white/70">{info}</div>
        </Modal>
      )}
    </div>
  );
}

/** Big result readout used by multiple games. */
export function ProfileRow({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between rounded-xl bg-ink-950/60 px-3 py-2.5 ring-1 ring-white/5', className)}>
      <span className="text-xs font-semibold uppercase tracking-wider text-white/40">{label}</span>
      <span className="font-mono text-sm font-bold">{value}</span>
    </div>
  );
}
