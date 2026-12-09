import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';

const W = 1000, H = 560, PADL = 70, PADB = 50;

export default function Limbo() {
  const [amount, setAmount] = useBetAmount('limbo', 1);
  const [target, setTarget] = useState(2);
  const [text, setText] = useState('2.00');
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<null | { result: number; win: boolean; id: number; done: boolean }>(null);
  const [history, setHistory] = useState<{ result: number; win: boolean; id: number }[]>([]);
  const num = useRef<HTMLSpanElement>(null);
  const path = useRef<SVGPathElement>(null);
  const area = useRef<SVGPathElement>(null);
  const head = useRef<SVGGElement>(null);
  const [ymax, setYmax] = useState(4);
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const setBalance = useStore((s) => s.setBalance);
  const chance = 99 / target;

  const yOf = (v: number, max: number) => H - PADB - (Math.log(v) / Math.log(max)) * (H - PADB - 40);
  const xOf = (p: number) => PADL + p * (W - PADL - 40);

  /** One launch; resolves to the round's net (null if it could not be placed) so autobet can chain it. */
  const play = async (stakeMul = 1): Promise<number | null> => {
    if (!requireLogin()) return null;
    setBusy(true);
    sfx.bet();
    try {
      const stake = Math.round(amount * stakeMul * 100) / 100;
      const r = await api('/games/limbo', { body: { amount: stake, target } });
      const result: number = r.result;
      const max = Math.max(2, target * 1.35, result * 1.15);
      setYmax(max);
      setState({ result, win: false, id: r.betId, done: false });
      useScene.getState().warp();
      sfx.whoosh();
      const dur = Math.min(2400, 700 + Math.log10(result + 1) * 900) * (ui === 'auto' ? 0.45 : 1);
      const t0 = performance.now();
      let lastTick = 0;
      await new Promise<void>((resolve) => {
        const frame = (now: number) => {
          const p = Math.max(0, Math.min(1, (now - t0) / dur));
          const e = 1 - Math.pow(1 - p, 3);
          const N = 60;
          let d = '';
          let a = '';
          let x = 0, y = 0;
          for (let i = 0; i <= N; i++) {
            const q = (i / N) * e;
            const v = Math.pow(result, Math.pow(q / Math.max(e, 0.0001), 1.7) * e);
            x = xOf(q);
            y = yOf(Math.max(1, v), max);
            d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
          }
          a = `${d}L${x.toFixed(1)},${H - PADB}L${PADL},${H - PADB}Z`;
          path.current?.setAttribute('d', d);
          area.current?.setAttribute('d', a);
          head.current?.setAttribute('transform', `translate(${x},${y})`);
          const cur = Math.pow(result, e);
          if (num.current) num.current.textContent = `${cur.toFixed(2)}×`;
          if (now - lastTick > 80) {
            sfx.tick();
            lastTick = now;
          }
          if (p < 1) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      const entry = { result, win: r.win, id: r.betId };
      setState({ ...entry, done: true });
      setHistory((h) => [entry, ...h].slice(0, 12));
      setBalance(r.balance);
      if (r.win) {
        sfx.win();
        if (target >= (ui === 'auto' ? 50 : 10)) showBigWin(r.payout, target, 'Limbo');
        else fx.coins(innerWidth * 0.4, innerHeight * 0.35, 30, 1);
        useScene.getState().flash('#d4ff3a');
      } else {
        sfx.lose();
        useScene.getState().flash('#ff4d2d');
      }
      return r.payout - r.amount;
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  };
  const auto = useAutoBet(play);
  const locked = busy || auto.running;

  const commit = (v: string) => {
    const n = Math.min(1000000, Math.max(1.01, Number(v) || 2));
    setTarget(Math.round(n * 100) / 100);
    setText(n.toFixed(2));
  };

  const done = state?.done;
  const color = !state || !done ? '#ece8df' : state.win ? '#d4ff3a' : '#ff4d2d';
  const ticks = [1, 1.5, 2, 3, 5, 10, 25, 100, 1000, 10000, 100000].filter((v) => v <= ymax);
  return (
    <GameShell
      id="limbo"
      transparent
      info={<p>Pick a target multiplier and launch. If the curve climbs to your target or beyond, you're paid stake × target. Win chance = 99% ÷ target.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={locked} />
          <div>
            <Label index="02" right={`${chance.toFixed(4)}%`}>Target</Label>
            <div className="flex h-14 items-center rounded-[3px] border border-paper/12 bg-ink-0/70 px-3 focus-within:border-acid">
              <input value={text} disabled={locked} onChange={(e) => setText(e.target.value)} onBlur={() => commit(text)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} className="num w-full bg-transparent text-xl font-semibold outline-none" />
              <span className="display text-3xl text-paper/40">×</span>
            </div>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5">
              {[1.5, 2, 5, 10, 100].map((v) => (
                <button key={v} disabled={locked} onClick={() => commit(String(v))} className={cn('label h-8 rounded-[2px] border transition', target === v ? 'border-paper bg-paper text-ink-0' : 'border-paper/10 text-paper/60 hover:border-paper/30')}>
                  {v}×
                </button>
              ))}
            </div>
          </div>
          <div>
            <Stat label="Payout" value={`${target.toFixed(2)}×`} />
            <Stat label="Profit on win" value={`+${fmt(amount * (target - 1))}`} tone="acid" />
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={busy} label="Launch" data-cursor="LAUNCH" />}
        </>
      }
    >
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,8,10,.55),rgba(8,8,10,.85))]" />
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="limbo-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity=".28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PADL} x2={W - 20} y1={yOf(v, ymax)} y2={yOf(v, ymax)} stroke="rgba(236,232,223,.07)" />
            <text x={PADL - 12} y={yOf(v, ymax) + 4} textAnchor="end" fill="rgba(236,232,223,.35)" fontSize="13" fontFamily="Martian Mono Variable">{v}×</text>
          </g>
        ))}
        <line x1={PADL} x2={W - 20} y1={yOf(Math.min(target, ymax), ymax)} y2={yOf(Math.min(target, ymax), ymax)} stroke="#e6c27a" strokeDasharray="6 6" strokeWidth="1.5" />
        <text x={W - 24} y={yOf(Math.min(target, ymax), ymax) - 8} textAnchor="end" fill="#e6c27a" fontSize="13" fontFamily="Martian Mono Variable">TARGET {target.toFixed(2)}×</text>
        <path ref={area} fill="url(#limbo-area)" />
        <path ref={path} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
        <g ref={head} transform={`translate(${PADL},${H - PADB})`}>
          <circle r="16" fill={color} opacity=".15" />
          <circle r="6.5" fill={color} />
        </g>
        <line x1={PADL} x2={PADL} y1={20} y2={H - PADB} stroke="rgba(236,232,223,.2)" />
        <line x1={PADL} x2={W - 20} y1={H - PADB} y2={H - PADB} stroke="rgba(236,232,223,.2)" />
      </svg>
      <div className="pointer-events-none absolute left-6 top-5 md:left-24 md:top-10">
        <div className="label text-paper/45">{!state ? 'Ready' : !done ? 'Climbing' : state.win ? 'Cleared target' : 'Fell short'}</div>
        <span ref={num} className="display block text-[clamp(4.5rem,11vw,10rem)] transition-colors duration-300" style={{ color }}>
          {state ? `${state.result.toFixed(2)}×` : '1.00×'}
        </span>
      </div>
      <div className="absolute right-4 top-4 flex max-w-[50%] flex-wrap justify-end gap-1.5">
        <AnimatePresence initial={false}>
          {history.map((h) => (
            <motion.span layout key={h.id} initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} className={cn('num px-2 py-1 text-[11px] font-semibold', h.win ? 'bg-acid text-ink-0' : 'border border-paper/12 text-paper/45')}>
              {h.result.toFixed(2)}×
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}
