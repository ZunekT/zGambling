import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { api } from '@/lib/api';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type Mode = 'calm' | 'wild';
type OmenCard = { index: number; id: string; name: string; rank: number; m: number };
type R = Settled & { mode: Mode; cards: OmenCard[]; steps: number[] };
type Table = Record<Mode, { max: number; cards: { id: string; name: string; m: number; p: number }[] }>;

/** Line-art glyphs for the twelve omens. */
function Glyph({ id }: { id: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const g: Record<string, React.ReactNode> = {
    storm: <><path d="M18 34a12 12 0 0 1 2-24 16 16 0 0 1 30 4 10 10 0 0 1-2 20z" {...p} /><path d="M34 36l-6 12h8l-6 12" {...p} /></>,
    crow: <><path d="M10 40c10-4 16-14 30-16l10-6-4 10c-4 14-18 22-36 12z" {...p} /><circle cx="44" cy="22" r="1.6" fill="currentColor" /><path d="M26 44l-4 12M32 42l2 12" {...p} /></>,
    moth: <><path d="M32 18v32" {...p} /><path d="M32 24C20 10 8 18 12 30s14 8 20 2c6 6 16 10 20-2s-8-20-20-6z" {...p} /><path d="M30 16l-4-6M34 16l4-6" {...p} /></>,
    hourglass: <><path d="M18 10h28M18 54h28M22 10c0 14 20 16 20 22s-20 8-20 22M42 10c0 14-20 16-20 22s20 8 20 22" {...p} /></>,
    anchor: <><circle cx="32" cy="14" r="5" {...p} /><path d="M32 19v34M22 28h20M12 38c2 10 10 16 20 16s18-6 20-16" {...p} /></>,
    mirror: <><ellipse cx="32" cy="26" rx="14" ry="18" {...p} /><path d="M32 44v14M24 58h16M26 18l6-4" {...p} /></>,
    key: <><circle cx="22" cy="22" r="10" {...p} /><path d="M29 29l22 22M42 42l6-6M47 47l5-5" {...p} /></>,
    lantern: <><path d="M24 14h16M26 14v-4h12v4M22 18h20l-2 30H24z" {...p} /><path d="M32 26c-4 6 4 8 0 14" {...p} /><path d="M20 52h24" {...p} /></>,
    tide: <><path d="M8 26c8-8 14 8 24 0s16 8 24 0M8 38c8-8 14 8 24 0s16 8 24 0M8 50c8-8 14 8 24 0s16 8 24 0" {...p} /></>,
    comet: <><circle cx="44" cy="20" r="7" {...p} /><path d="M39 25L10 54M42 28L20 56M36 22L8 44" {...p} /></>,
    eye: <><path d="M6 32c8-12 18-18 26-18s18 6 26 18c-8 12-18 18-26 18S14 44 6 32z" {...p} /><circle cx="32" cy="32" r="8" {...p} /><circle cx="32" cy="32" r="2.5" fill="currentColor" /></>,
    sun: <><circle cx="32" cy="32" r="11" {...p} />{Array.from({ length: 12 }).map((_, i) => <path key={i} d="M32 8v7" transform={`rotate(${i * 30} 32 32)`} {...p} />)}</>,
  };
  return <svg viewBox="0 0 64 64" className="h-full w-full">{g[id] ?? g.eye}</svg>;
}

function OmenCardView({ c, open, delay }: { c?: OmenCard; open: boolean; delay: number }) {
  const good = (c?.m ?? 1) >= 1;
  return (
    <div className="relative h-[230px] w-[150px] sm:h-[270px] sm:w-[176px]" style={{ perspective: 1000 }}>
      <motion.div className="absolute inset-0 preserve-3d" animate={{ rotateY: open ? 0 : 180 }} transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}>
        <div className={cn('absolute inset-0 flex flex-col items-center justify-between rounded-[8px] border-2 bg-[linear-gradient(160deg,#17161b,#0b0b0e)] p-4 backface-hidden', good ? 'border-gold/70 text-gold' : 'border-ember/60 text-ember')}>
          <div className="label w-full text-center text-[10px] tracking-[.3em] opacity-70">{c ? ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][c.rank] : ''}</div>
          <div className="h-20 w-20 sm:h-24 sm:w-24">{c && <Glyph id={c.id} />}</div>
          <div className="text-center">
            <div className="serif text-xl leading-none text-paper">{c?.name}</div>
            <div className="display mt-1 text-4xl">{c ? `${c.m}×` : ''}</div>
          </div>
        </div>
        <div className="absolute inset-0 grid place-items-center rounded-[8px] border-2 border-gold/30 bg-[repeating-linear-gradient(45deg,#141418_0_10px,#101013_10px_20px)] [transform:rotateY(180deg)] backface-hidden">
          <div className="grid h-24 w-24 place-items-center rounded-full border border-gold/40 text-gold/70">
            <svg viewBox="0 0 64 64" className="h-14 w-14"><path d="M32 6l6 20 20 6-20 6-6 20-6-20-20-6 20-6z" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function Oracle() {
  const [amount, setAmount] = useBetAmount('oracle', 1);
  const [mode, setMode] = useState<Mode>('calm');
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const [table, setTable] = useState<Table | null>(null);
  const [open, setOpen] = useState(0);
  const [show, setShow] = useState(false);
  const g = useInstant<R>('oracle', 'Oracle', '#e6c27a');
  useEffect(() => {
    api<Table>('/games/oracle/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const r = g.last;
  const play = (stakeMul = 1) =>
    g.play({ amount: Math.round(amount * stakeMul * 100) / 100, mode }, async () => {
      setShow(false);
      setOpen(0);
      const t = ui === 'auto' ? 0.35 : 1;
      await sleep(250 * t);
      for (let i = 1; i <= 3; i++) {
        setOpen(i);
        sfx.reveal();
        await sleep(700 * t);
      }
      setShow(true);
    });
  const auto = useAutoBet(play);
  const running = open > 0 && r ? r.steps[open - 1] : 1;
  return (
    <GameShell
      id="oracle"
      info={<p>Three omen cards are turned one after another. Each carries a multiplier — some below one, some far above — and your payout is all three multiplied together. The calm deck stays close to your stake; the wild deck can wipe it out or multiply it a thousand times.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={g.busy || auto.running} />
          <div>
            <Label index="02" right={table ? `max ${table[mode].max}×` : ''}>Deck</Label>
            <Segmented value={mode} onChange={setMode} disabled={g.busy || auto.running} options={[{ value: 'calm', label: 'Calm' }, { value: 'wild', label: 'Wild' }]} />
          </div>
          <div className="grid grid-cols-3 gap-px bg-paper/10">
            {(table?.[mode].cards ?? []).map((c) => (
              <div key={c.id} className={cn('bg-ink-1 px-2 py-1.5', c.m >= 1 ? 'text-gold' : 'text-ember/80')}>
                <div className="label truncate text-[9px] text-paper/45">{c.name.replace('The ', '')}</div>
                <div className="num text-[12px] font-semibold">{c.m}× <span className="text-paper/30">{(c.p * 100).toFixed(1)}%</span></div>
              </div>
            ))}
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} disabled={g.busy} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={g.busy} label="Read the cards" data-cursor="DRAW" />}
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[580px] flex-col items-center justify-center gap-8 bg-[radial-gradient(70%_60%_at_50%_40%,rgba(230,194,122,.08),transparent)] p-6">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 sm:gap-5">
              <OmenCardView c={r?.cards[i]} open={open > i} delay={0} />
              {i < 2 && <span className="display text-4xl text-paper/25">×</span>}
            </div>
          ))}
        </div>
        <motion.div key={`${open}-${g.tape.length}`} initial={{ scale: 1.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cn('display text-7xl', running >= 1 ? 'text-gold' : 'text-ember')}>
          {open ? `${running}×` : '— ×'}
        </motion.div>
        <ResultBand show={show && !!r && ui === 'manual'} tone={r && r.multiplier >= 1 ? 'win' : 'lose'} title={r ? `${r.multiplier}×` : ''} sub={r ? (r.payout > 0 ? `${fmt(r.payout)} coins` : 'the omens turned') : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
