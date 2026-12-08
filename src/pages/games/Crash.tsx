import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Tape } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene, worldBoost } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type R = { active: boolean; amount: number; auto: number | null; elapsed: number; k: number; crash?: number; crashed?: boolean; multiplier?: number; payout?: number; balance?: number; betId?: number };
const W = 1000, H = 560, PL = 70, PB = 46;

export default function Crash() {
  const [amount, setAmount] = useBetAmount('crash', 1);
  const [autoText, setAutoText] = useState(() => localStorage.getItem('zg_crash_auto') ?? '2.00');
  const [useAuto, setUseAuto] = useState(false);
  const [history, setHistory] = useState<{ id: number; label: string; win: boolean }[]>([]);
  const [result, setResult] = useState<null | { crash: number; cashed: number | null }>(null);
  const [live, setLive] = useState(1);
  const base = useRef(0);
  const k = useRef(0.00006);
  const path = useRef<SVGPathElement>(null);
  const head = useRef<SVGGElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const ticking = useRef(false);

  const round = useRound<R>('crash', (r) => {
    ticking.current = false;
    worldBoost.value = 0;
    const cashed = r.multiplier && r.multiplier > 0 ? r.multiplier : null;
    setResult({ crash: r.crash ?? 0, cashed });
    setHistory((h) => [{ id: r.betId ?? Date.now(), label: `${(r.crash ?? 0).toFixed(2)}×`, win: !!cashed }, ...h].slice(0, 14));
    if (cashed) {
      sfx.win();
      sfx.coin();
      useScene.getState().flash('#d4ff3a');
      if (cashed >= 10) showBigWin(r.payout ?? 0, cashed, 'Crash');
      else fx.coins(innerWidth * 0.4, innerHeight * 0.4, 30, 1.1);
    } else {
      sfx.explode();
      useScene.getState().flash('#ff4d2d');
    }
  });
  const { state, playing, busy } = round;

  // sync clock whenever the server tells us the elapsed time
  useEffect(() => {
    if (state?.active) {
      base.current = performance.now() - state.elapsed;
      k.current = state.k;
    }
  }, [state]);

  // render loop
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let lastTick = 0;
    let lastUi = 0;
    const loop = (now: number) => {
      const t = now - base.current;
      const m = t > 0 ? Math.exp(k.current * t) : 1;
      if (now - lastUi > 100) {
        lastUi = now;
        setLive(m);
      }
      worldBoost.value = Math.log(m) * 1.4;
      const max = Math.max(2, m * 1.25);
      const tMax = Math.max(8000, t * 1.15);
      const N = 50;
      let d = '';
      let x = PL, y = H - PB;
      for (let i = 0; i <= N; i++) {
        const tt = (Math.max(0, t) * i) / N;
        const v = Math.exp(k.current * tt);
        x = PL + (tt / tMax) * (W - PL - 40);
        y = H - PB - (Math.log(v) / Math.log(max)) * (H - PB - 40);
        d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      }
      path.current?.setAttribute('d', d);
      head.current?.setAttribute('transform', `translate(${x},${y})`);
      if (num.current) num.current.textContent = t < 0 ? `${(-t / 1000).toFixed(1)}s` : `${m.toFixed(2)}×`;
      if (now - lastTick > 250 && !ticking.current) {
        lastTick = now;
        ticking.current = true;
        round.act('tick', {}, { silent: true }).finally(() => (ticking.current = false));
      }
      if (t > 0 && Math.floor(m * 10) !== Math.floor(Math.exp(k.current * (t - 16)) * 10)) sfx.tick();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      worldBoost.value = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  useEffect(() => () => void (worldBoost.value = 0), []);

  const start = async () => {
    setResult(null);
    localStorage.setItem('zg_crash_auto', autoText);
    sfx.bet();
    const r = await round.start({ amount, auto: useAuto ? Number(autoText) : undefined });
    if (r?.active) {
      useScene.getState().warp();
      sfx.whoosh();
    }
  };

  const cashout = () => round.act('cashout');
  const color = result ? (result.cashed ? '#d4ff3a' : '#ff4d2d') : '#ece8df';
  const ticks = [1, 1.5, 2, 3, 5, 10, 25, 100, 1000];
  return (
    <GameShell
      id="crash"
      transparent
      info={
        <>
          <p>Place a stake and launch. A multiplier climbs from 1.00× until it crashes at a point fixed before take-off. Cash out before the crash to win stake × multiplier.</p>
          <p>Set an auto cash-out to bank a target automatically. Chance to reach x is 99% ÷ x.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={<button onClick={() => setUseAuto((a) => !a)} className={cn('label', useAuto ? 'text-acid' : 'text-paper/40')}>{useAuto ? 'on' : 'off'}</button>}>Auto cash-out</Label>
            <div className={cn('flex h-12 items-center rounded-[3px] border border-paper/12 bg-ink-0/70 px-3 focus-within:border-acid', !useAuto && 'opacity-40')}>
              <input value={autoText} disabled={!useAuto || playing} onChange={(e) => setAutoText(e.target.value)} className="num w-full bg-transparent text-lg font-semibold outline-none" />
              <span className="display text-2xl text-paper/40">×</span>
            </div>
          </div>
          <div>
            <Stat label="Live" value={playing ? `${live.toFixed(2)}×` : '—'} tone={playing ? 'acid' : undefined} />
            <Stat label="Cash-out value" value={playing && state ? fmt(state.amount * live) : '—'} />
          </div>
          {playing ? (
            <Button size="xl" variant="paper" className="w-full" onClick={cashout} disabled={busy || live <= 1} label={`Cash ${fmt((state?.amount ?? 0) * live)}`} data-cursor="CASH" />
          ) : (
            <Button size="xl" className="w-full" onClick={start} loading={busy} label="Launch" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,8,10,.5),rgba(8,8,10,.85))]" />
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        {ticks.map((v, i) => (
          <text key={v} x={PL - 12} y={H - PB - (i / (ticks.length - 1)) * (H - PB - 40) + 4} textAnchor="end" fill="rgba(236,232,223,.25)" fontSize="12" fontFamily="Martian Mono Variable">{v}×</text>
        ))}
        <line x1={PL} x2={PL} y1={20} y2={H - PB} stroke="rgba(236,232,223,.2)" />
        <line x1={PL} x2={W - 20} y1={H - PB} y2={H - PB} stroke="rgba(236,232,223,.2)" />
        <path ref={path} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${color})` }} />
        <g ref={head} transform={`translate(${PL},${H - PB})`}>
          <circle r="18" fill={color} opacity=".15" />
          <circle r="7" fill={color} />
        </g>
      </svg>
      <div className="pointer-events-none absolute left-6 top-5 md:left-24 md:top-10">
        <div className="label text-paper/45">{playing ? (live <= 1 ? 'Launching' : 'In flight') : result ? (result.cashed ? `Cashed at ${result.cashed.toFixed(2)}×` : 'Crashed') : 'Ready'}</div>
        <span ref={num} className="display block text-[clamp(4.5rem,11vw,10rem)]" style={{ color }}>
          {result ? `${result.crash.toFixed(2)}×` : '1.00×'}
        </span>
        {result && !result.cashed && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="label text-ember">Busted</motion.div>}
      </div>
      <Tape className="absolute right-4 top-4 max-w-[50%]" items={history} />
    </GameShell>
  );
}
