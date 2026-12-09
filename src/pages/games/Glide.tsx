import { useMemo, useState } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { Tape } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type R = Settled & { result: number; target: number; win: boolean };
const TILE = 112;
const fake = () => Math.max(1, Math.floor((0.99 / (1 - Math.random())) * 100) / 100);
const tone = (m: number) => (m >= 100 ? '#d4ff3a' : m >= 10 ? '#e6c27a' : m >= 2 ? '#7fd6ff' : m >= 1.5 ? '#b9d6ff' : '#3a3a44');

export default function Glide() {
  const [amount, setAmount] = useBetAmount('glide', 1);
  const [target, setTarget] = useState(2);
  const [text, setText] = useState('2.00');
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const [tiles, setTiles] = useState<number[]>(() => Array.from({ length: 40 }, fake));
  const [done, setDone] = useState(false);
  const x = useMotionValue(0);
  const g = useInstant<R>('glide', 'Glide', '#7fd6ff');
  const chance = useMemo(() => Math.min(99, 99 / target), [target]);
  const r = g.last;
  const play = (stakeMul = 1) =>
    g.play({ amount: Math.round(amount * stakeMul * 100) / 100, target }, async (res) => {
      setDone(false);
      const STOP = 46;
      const strip = Array.from({ length: 56 }, fake);
      strip[STOP] = res.result;
      setTiles(strip);
      x.set(0);
      let last = 0;
      await animate(x, -(STOP * TILE), {
        duration: ui === 'auto' ? 1.1 : 3.2,
        ease: [0.08, 0.7, 0.16, 1],
        onUpdate: (v) => {
          const k = Math.floor(-v / TILE);
          if (k !== last) {
            last = k;
            sfx.tick();
          }
        },
      });
      setDone(true);
    });
  const auto = useAutoBet(play);
  const commit = (v: string) => {
    const n = Math.min(1000, Math.max(1.01, Number(v.replace(',', '.')) || 1.01));
    setTarget(Math.round(n * 100) / 100);
    setText(n.toFixed(2));
  };
  return (
    <GameShell
      id="glide"
      info={<p>Choose a target multiplier, then send the strip flying. It stops on a random multiplier under the pointer: if that is at or above your target, you win your target. The chance of reaching any target x is 99 / x percent.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={g.busy || auto.running} />
          <div>
            <Label index="02">Target</Label>
            <div className="flex h-14 items-center rounded-[3px] border border-paper/12 bg-ink-0/70 px-3 focus-within:border-acid">
              <input value={text} disabled={g.busy || auto.running} onChange={(e) => setText(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)} className="num w-full bg-transparent text-2xl font-semibold outline-none" inputMode="decimal" />
              <span className="num text-paper/40">×</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {[1.5, 2, 5, 10, 100].map((v) => (
                <button key={v} disabled={g.busy || auto.running} onClick={() => commit(String(v))} className="label h-8 rounded-[2px] border border-paper/10 text-paper/60 hover:border-paper/40 hover:text-paper">{v}×</button>
              ))}
            </div>
          </div>
          <div>
            <Stat label="Win chance" value={`${chance.toFixed(2)}%`} />
            <Stat label="Profit on win" value={fmt(amount * (target - 1))} tone="acid" />
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} disabled={g.busy} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={g.busy} label="Glide" data-cursor="GO" />}
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[460px] flex-col items-center justify-center gap-10 overflow-hidden">
        <div className="relative w-full overflow-hidden py-8" style={{ maskImage: 'linear-gradient(90deg, transparent, black 18%, black 82%, transparent)' }}>
          <div className="absolute left-1/2 top-0 z-10 h-full w-[3px] -translate-x-1/2 bg-acid shadow-[0_0_18px_#d4ff3a]" />
          <motion.div className="flex" style={{ x, paddingLeft: `calc(50% - ${TILE / 2}px)` }}>
            {tiles.map((m, i) => (
              <div key={i} className="shrink-0 px-1" style={{ width: TILE }}>
                <div className="grid h-24 place-items-center rounded-[4px] border border-paper/10" style={{ background: `linear-gradient(180deg, ${tone(m)}33, ${tone(m)}11)`, color: tone(m) === '#3a3a44' ? 'rgba(236,232,223,.5)' : tone(m) }}>
                  <span className="num text-xl font-bold">{m >= 100 ? m.toFixed(0) : m.toFixed(2)}×</span>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
        <motion.div key={`${done}-${g.tape.length}`} initial={{ scale: 1.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cn('display text-7xl', done && r ? (r.win ? 'text-acid' : 'text-ember') : 'text-paper/30')}>
          {done && r ? `${r.result.toFixed(2)}×` : `≥ ${target.toFixed(2)}×`}
        </motion.div>
      </div>
    </GameShell>
  );
}
