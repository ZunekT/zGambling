import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { LiveTable } from './LiveTable';
import { Modal } from './ui/Modal';
import { Icon } from './ui/Icons';
import { FairnessPanel } from './FairnessPanel';
import { StretchText } from './home/StretchText';
import { useStore } from '@/lib/store';
import { ORIGINALS } from '@/lib/games';
import { usePrefs } from '@/lib/prefs';
import { sfx } from '@/lib/sound';
import { cn } from '@/lib/utils';

/** Table games get a felt stage; the colour follows the usual house dress for each table. */
const FELT: Record<string, 'green' | 'blue' | 'red'> = {
  blackjack: 'green', war: 'green', reddog: 'green', andarbahar: 'green', deuces: 'green', roulette: 'green', craps: 'green',
  baccarat: 'blue', sicbo: 'blue', dicepoker: 'blue', luckyseven: 'blue',
  dragontiger: 'red', moneywheel: 'red',
};

export function GameShell({
  id, controls, children, info, stageClass, transparent, felt,
}: {
  id: string;
  controls: React.ReactNode;
  children: React.ReactNode;
  info?: React.ReactNode;
  stageClass?: string;
  transparent?: boolean;
  /** override the felt stage (false = plain) */
  felt?: 'green' | 'blue' | 'red' | false;
}) {
  const g = ORIGINALS.find((x) => x.id === id)!;
  const [fairOpen, setFairOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const disabled = useStore((s) => s.config?.disabledGames.includes(id));
  const i = ORIGINALS.indexOf(g);
  const prev = ORIGINALS[(i + ORIGINALS.length - 1) % ORIGINALS.length];
  const next = ORIGINALS[(i + 1) % ORIGINALS.length];
  const fav = usePrefs((s) => s.favs.includes(id));
  const toggleFav = usePrefs((s) => s.toggleFav);
  useEffect(() => usePrefs.getState().trackPlay(id), [id]);
  const cloth = transparent ? false : felt ?? FELT[id] ?? false;
  const rtp = g.rtp ?? '99.00%';
  const edge = (100 - parseFloat(rtp)).toFixed(2);
  return (
    <div className="mx-auto max-w-[1500px] px-3 pt-4 md:px-8">
      <div className="label flex flex-wrap items-center justify-between gap-3 border-b border-paper/10 pb-3 text-paper/45">
        <div className="flex items-center gap-3">
          <Link to="/games" className="hover:text-acid">Games</Link>
          <span>/</span>
          <span className="text-paper/80">{g.index}</span>
          <span className="hidden sm:inline">— house edge {edge}% · RTP {rtp} · max {g.max}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              sfx.click();
              toggleFav(id);
            }}
            className={cn('flex h-8 items-center gap-1.5 rounded-[2px] px-2.5 transition hover:bg-paper hover:text-ink-0', fav ? 'text-acid' : 'text-paper/70')}
          >
            {fav ? <Icon.starFill size={14} /> : <Icon.star size={14} />} {fav ? 'Saved' : 'Save'}
          </button>
          {info && (
            <button onClick={() => setInfoOpen(true)} className="flex h-8 items-center gap-1.5 rounded-[2px] px-2.5 text-paper/70 transition hover:bg-paper hover:text-ink-0">
              <Icon.info size={14} /> Rules
            </button>
          )}
          <button onClick={() => setFairOpen(true)} className="flex h-8 items-center gap-1.5 rounded-[2px] px-2.5 text-acid transition hover:bg-acid hover:text-ink-0">
            <Icon.shield size={14} /> Fairness
          </button>
        </div>
      </div>

      <div className="mb-5 mt-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[clamp(3.8rem,10vw,9rem)] leading-none">
          <StretchText text={g.name} delay={0.25} />
        </h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="serif max-w-xs pb-3 text-2xl leading-tight text-paper/65">
          {g.tagline}
        </motion.p>
      </div>

      {disabled && <div className="label mb-4 border border-ember/40 bg-ember/10 px-4 py-3 text-ember">This table is closed by the house right now.</div>}

      <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
        <motion.div
          initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
          animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1], delay: 0.15 }}
          className={cn('ticks relative min-h-[520px] overflow-hidden rounded-[4px] border border-paper/12', cloth ? `felt felt-${cloth}` : !transparent && 'bg-ink-1/85', stageClass)}
        >
          {cloth ? g.cat === 'cards' && <div className="felt-rail" /> : !transparent && <div className="dotgrid pointer-events-none absolute inset-0 opacity-60" />}
          {children}
        </motion.div>
        <motion.aside
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
          className="panel h-fit space-y-5 rounded-[4px] p-4"
        >
          {controls}
        </motion.aside>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link to={prev.path} className="group panel flex items-center justify-between rounded-[4px] px-4 py-3">
          <span className="label text-paper/40">← {prev.index}</span>
          <span className="display text-3xl transition-colors group-hover:text-acid">{prev.name}</span>
        </Link>
        <Link to={next.path} className="group panel flex items-center justify-between rounded-[4px] px-4 py-3">
          <span className="display text-3xl transition-colors group-hover:text-acid">{next.name}</span>
          <span className="label text-paper/40">{next.index} →</span>
        </Link>
      </div>

      <div className="mt-10">
        <LiveTable limit={8} />
      </div>

      <Modal open={fairOpen} onClose={() => setFairOpen(false)} kicker="(Fairness) — your seeds" title="Provably fair" className="max-w-lg">
        <FairnessPanel />
      </Modal>
      {info && (
        <Modal open={infoOpen} onClose={() => setInfoOpen(false)} kicker={`(${g.index}) — how it works`} title={`${g.name} rules`} className="max-w-lg">
          <div className="serif space-y-3 text-xl leading-snug text-paper/75">{info}</div>
        </Modal>
      )}
    </div>
  );
}

/** Large result readout block used on stages. */
export function Readout({ label, value, tone, className }: { label: string; value: React.ReactNode; tone?: 'acid' | 'ember' | 'paper'; className?: string }) {
  return (
    <div className={className}>
      <div className="label text-paper/40">{label}</div>
      <div className={cn('display mt-1 text-5xl', tone === 'acid' && 'text-acid', tone === 'ember' && 'text-ember')}>{value}</div>
    </div>
  );
}
