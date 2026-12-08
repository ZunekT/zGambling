import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { ResultBand } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Runner = { i: number; p: number; m: number };
type R = { winner: number; order: number[]; seeds: number[]; runner: number; multiplier: number; payout: number; amount: number; balance: number };
const COLORS = ['#d4ff3a', '#ff4d2d', '#7fd6ff', '#e6c27a', '#b99bff', '#ece8df'];
const NAMES = ['Voltage', 'Ember', 'Glacier', 'Bullion', 'Phantom', 'Ghost'];

function DroneSvg({ color, spin }: { color: string; spin: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12 drop-shadow-[0_8px_8px_rgba(0,0,0,.7)]">
      {[[14, 14], [50, 14], [14, 50], [50, 50]].map(([x, y], i) => (
        <g key={i}>
          <line x1="32" y1="32" x2={x} y2={y} stroke="#3a3a44" strokeWidth="4" />
          <circle cx={x} cy={y} r="10" fill="none" stroke={color} strokeOpacity=".5" strokeWidth="1.5" />
          <motion.rect x={x - 9} y={y - 1.2} width="18" height="2.4" rx="1" fill="#ece8df" animate={{ rotate: 360 }} transition={{ duration: spin ? 0.08 : 0.5, repeat: Infinity, ease: 'linear' }} style={{ originX: `${x}px`, originY: `${y}px` }} />
        </g>
      ))}
      <rect x="22" y="24" width="20" height="16" rx="4" fill="#141417" stroke={color} strokeWidth="2" />
      <rect x="27" y="38" width="10" height="3" fill={color} />
    </svg>
  );
}

export default function Derby() {
  const [amount, setAmount] = useBetAmount('derby', 1);
  const [runners, setRunners] = useState<Runner[]>([]);
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [race, setRace] = useState<R | null>(null);
  const [show, setShow] = useState(false);
  const pos = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const els = useRef<HTMLDivElement[]>([]);
  const setBalance = useStore((s) => s.setBalance);
  useEffect(() => {
    api('/games/derby/table', { silent: true }).then(setRunners).catch(() => {});
  }, []);

  const run = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setShow(false);
    sfx.bet();
    try {
      const r = await api<R>('/games/derby', { body: { amount, runner: pick } });
      setBalance(useStore.getState().user!.balance - r.amount);
      setRace(r);
      // finish times: winner first, then the rest in order
      const finish = r.order.map((idx, rank) => ({ idx, t: 4.6 + rank * 0.28 + r.seeds[idx] * 0.15 }));
      const T = Object.fromEntries(finish.map((f) => [f.idx, f.t]));
      const t0 = performance.now();
      sfx.whoosh();
      await new Promise<void>((resolve) => {
        const frame = (now: number) => {
          const t = (now - t0) / 1000;
          let done = true;
          for (let i = 0; i < 6; i++) {
            const k = Math.min(1, t / T[i]);
            if (k < 1) done = false;
            const wobble = Math.sin(t * (2 + r.seeds[i] * 3) + i) * 0.025 * (1 - k);
            const p = Math.min(1, Math.max(0, k * k * (3 - 2 * k) + wobble));
            pos.current[i] = p;
            const el = els.current[i];
            if (el) el.style.left = `calc(${p * 100}% * 0.9)`;
          }
          if (Math.random() < 0.08) sfx.tick();
          if (!done) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      setBalance(r.balance);
      setShow(true);
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Drone Derby');
      else if (r.multiplier > 0) {
        sfx.win();
        fx.coins(innerWidth * 0.45, innerHeight * 0.45, 28, 1);
        useScene.getState().flash(COLORS[r.winner]);
      } else sfx.lose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  };

  return (
    <GameShell
      id="derby"
      info={<p>Six racing drones with fixed odds — favourites win more often but pay less. Back one and watch the race; if it crosses the line first you're paid at its odds.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label index="02">Back a drone</Label>
            <div className="space-y-1">
              {runners.map((d) => (
                <button key={d.i} disabled={busy} onClick={() => { sfx.click(); setPick(d.i); }} className={cn('flex w-full items-center gap-3 rounded-[3px] border px-3 py-2 text-left transition', pick === d.i ? 'border-acid bg-acid/[.07]' : 'border-paper/10 hover:border-paper/30')}>
                  <span className="h-3 w-3 rounded-full" style={{ background: COLORS[d.i] }} />
                  <span className="flex-1 text-[13px] font-medium">{NAMES[d.i]}</span>
                  <span className="label text-paper/40">{(d.p * 100).toFixed(0)}%</span>
                  <span className="num w-14 text-right text-[13px] font-semibold">{d.m}×</span>
                </button>
              ))}
            </div>
          </div>
          <Button size="xl" className="w-full" onClick={run} loading={busy} label={`Race · ${NAMES[pick]}`} data-cursor="RACE" />
        </>
      }
    >
      <div className="relative flex h-full min-h-[520px] flex-col justify-center gap-2 p-4 md:p-8">
        <div className="absolute inset-y-6 right-[8%] w-3 bg-[repeating-linear-gradient(0deg,#ece8df_0_10px,#08080a_10px_20px)] opacity-70" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={cn('relative h-16 border-b border-dashed border-paper/10', pick === i && 'bg-acid/[.04]')}>
            <span className="label absolute left-1 top-1 text-paper/30">{String(i + 1).padStart(2, '0')} · {NAMES[i]}</span>
            <div ref={(el) => { if (el) els.current[i] = el; }} className="absolute top-1/2 -translate-y-1/2" style={{ left: 0 }}>
              <DroneSvg color={COLORS[i]} spin={busy} />
            </div>
            {race && !busy && race.order.indexOf(i) < 3 && (
              <span className={cn('display absolute right-2 top-1/2 -translate-y-1/2 text-3xl', race.order[0] === i ? 'text-acid' : 'text-paper/40')}>{race.order.indexOf(i) + 1}</span>
            )}
          </div>
        ))}
        <ResultBand
          show={show && !!race}
          tone={race && race.multiplier > 0 ? 'win' : 'lose'}
          title={race ? `${NAMES[race.winner]} wins` : ''}
          sub={race && race.multiplier > 0 ? `${race.multiplier}× · +${fmt(race.payout)}` : 'your drone missed the podium top'}
          onClose={() => setShow(false)}
        />
      </div>
    </GameShell>
  );
}
