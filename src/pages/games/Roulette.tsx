import { useEffect, useRef, useState } from 'react';
import { animate } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const SEG = 360 / 37;
const C = 200;
const colorOf = (n: number) => (n === 0 ? '#3f7d20' : RED.has(n) ? '#c8321c' : '#141417');
const rad = (d: number) => (d * Math.PI) / 180;

type R = { number: number; color: string; payout: number; amount: number; balance: number; lines: Record<string, number>; multiplier: number };

function pocketPath(i: number, r1: number, r2: number) {
  const a0 = rad((i - 0.5) * SEG), a1 = rad((i + 0.5) * SEG);
  const p = (a: number, r: number) => `${C + r * Math.sin(a)},${C - r * Math.cos(a)}`;
  return `M${p(a0, r2)} A${r2},${r2} 0 0 1 ${p(a1, r2)} L${p(a1, r1)} A${r1},${r1} 0 0 0 ${p(a0, r1)} Z`;
}

export default function Roulette() {
  const chips = useChipBets(1);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<R | null>(null);
  const [show, setShow] = useState(false);
  const [history, setHistory] = useState<{ id: number; label: string; win: boolean }[]>([]);
  const setBalance = useStore((s) => s.setBalance);
  const wheel = useRef<SVGGElement>(null);
  const ball = useRef<SVGCircleElement>(null);
  const st = useRef({ w: 0, b: 0, br: 178, rel: null as number | null, spinning: false });

  // idle loop: wheel drifts, a landed ball rides along with its pocket
  useEffect(() => {
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const s = st.current;
      const dt = (now - last) / 1000;
      last = now;
      if (!s.spinning) {
        s.w += dt * 12;
        if (s.rel !== null) s.b = s.w + s.rel;
      }
      wheel.current?.setAttribute('transform', `rotate(${s.w} ${C} ${C})`);
      if (ball.current) {
        ball.current.setAttribute('cx', String(C + s.br * Math.sin(rad(s.b))));
        ball.current.setAttribute('cy', String(C - s.br * Math.cos(rad(s.b))));
        ball.current.style.opacity = s.rel === null && !s.spinning ? '0' : '1';
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const spin = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setShow(false);
    sfx.bet();
    try {
      const res = await api<R>('/games/roulette', { body: { bets: chips.bets } });
      setBalance(useStore.getState().user!.balance - res.amount);
      const s = st.current;
      s.spinning = true;
      s.rel = null;
      const idx = ORDER.indexOf(res.number);
      const w0 = s.w, w1 = w0 + 360 * 2 + 140 + Math.random() * 60;
      const target = (((idx * SEG + w1) % 360) + 360) % 360;
      const b0 = s.b;
      const b1 = b0 - 360 * 6 - ((((b0 - target) % 360) + 360) % 360);
      sfx.whoosh();
      let lastTick = 0;
      await Promise.all([
        animate(w0, w1, { duration: 5.2, ease: [0.15, 0.55, 0.2, 1], onUpdate: (v) => (s.w = v) }),
        animate(b0, b1, {
          duration: 5.2,
          ease: [0.22, 0.6, 0.3, 1],
          onUpdate: (v) => {
            s.b = v;
            if (performance.now() - lastTick > 90) {
              lastTick = performance.now();
              sfx.tick();
            }
          },
        }),
        animate(178, [178, 178, 162, 155, 151, 150], { duration: 5.2, times: [0, 0.62, 0.76, 0.86, 0.94, 1], onUpdate: (v) => (s.br = v) }),
      ]);
      s.rel = idx * SEG;
      s.spinning = false;
      sfx.reelStop();
      setR(res);
      setHistory((h) => [{ id: Date.now(), label: String(res.number), win: res.payout > res.amount }, ...h].slice(0, 16));
      setBalance(res.balance);
      setShow(true);
      if (res.multiplier >= 10) showBigWin(res.payout, res.multiplier, 'Roulette');
      else if (res.payout > res.amount) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.45, 26, 1);
        useScene.getState().flash(res.color === 'red' ? '#ff4d2d' : '#d4ff3a');
      } else sfx.lose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  };

  const win = (k: string) => !busy && !!r && (r.lines[k] ?? 0) > 0;
  const numberSpot = (n: number) => (
    <BetSpot key={n} id={`n${n}`} bets={chips.bets} place={chips.place} disabled={busy} win={win(`n${n}`)} className="h-12 border-paper/10">
      <div className="grid h-full place-items-center">
        <span className={cn('num grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold', !busy && r?.number === n ? 'ring-2 ring-acid' : '')} style={{ background: colorOf(n) }}>
          {n}
        </span>
      </div>
    </BetSpot>
  );
  return (
    <GameShell
      id="roulette"
      info={
        <>
          <p>European single-zero roulette. Place chips on numbers or outside bets, then spin.</p>
          <p>Straight up 35:1 · dozens and columns 2:1 · red/black, odd/even, 1–18/19–36 pay 1:1. Zero loses all outside bets.</p>
        </>
      }
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={busy} />
          <Button size="xl" className="w-full" onClick={spin} loading={busy} disabled={!chips.total} label="Spin" data-cursor="SPIN" />
          <div>
            <Label index="02">Last numbers</Label>
            <div className="flex flex-wrap gap-1">
              {history.map((h) => (
                <span key={h.id} className="num grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold" style={{ background: colorOf(Number(h.label)) }}>{h.label}</span>
              ))}
            </div>
          </div>
        </>
      }
    >
      <div className="relative flex h-full min-h-[620px] flex-col">
        <div className="relative flex flex-1 items-center justify-center py-4" style={{ perspective: 1000 }}>
          <div style={{ transform: 'rotateX(48deg)', transformStyle: 'preserve-3d' }}>
            <svg viewBox="0 0 400 400" className="h-[min(70vw,360px)] w-[min(70vw,360px)] drop-shadow-[0_40px_40px_rgba(0,0,0,.7)]">
              <defs>
                <radialGradient id="rl-cone" cx="45%" cy="40%">
                  <stop offset="0" stopColor="#f2f2f6" />
                  <stop offset=".5" stopColor="#9a9aa4" />
                  <stop offset="1" stopColor="#2a2a31" />
                </radialGradient>
                <radialGradient id="rl-wood" cx="50%" cy="50%">
                  <stop offset=".85" stopColor="#2b1d10" />
                  <stop offset="1" stopColor="#120c06" />
                </radialGradient>
              </defs>
              <circle cx={C} cy={C} r={198} fill="url(#rl-wood)" />
              <circle cx={C} cy={C} r={186} fill="#0b0b0d" stroke="#c9b48a" strokeOpacity=".4" />
              <g ref={wheel}>
                {ORDER.map((n, i) => (
                  <g key={n}>
                    <path d={pocketPath(i, 128, 170)} fill={colorOf(n)} stroke="#c9b48a" strokeOpacity=".7" strokeWidth=".8" />
                    <text x={C} y={C - 156} transform={`rotate(${i * SEG} ${C} ${C})`} textAnchor="middle" fontSize="11" fontWeight="800" fill="#ece8df" fontFamily="Martian Mono Variable">{n}</text>
                  </g>
                ))}
                <circle cx={C} cy={C} r={126} fill="url(#rl-cone)" />
                {[0, 45, 90, 135].map((a) => (
                  <rect key={a} x={C - 3} y={C - 70} width="6" height="140" rx="3" fill="#cfd0d6" transform={`rotate(${a} ${C} ${C})`} />
                ))}
                <circle cx={C} cy={C} r={16} fill="#e6c27a" />
              </g>
              <circle ref={ball} r="7" fill="#ffffff" stroke="#9a9aa4" strokeWidth="1" style={{ opacity: 0 }} />
            </svg>
          </div>
          {r && !busy && (
            <div className="pointer-events-none absolute right-4 top-4 text-right">
              <div className="label text-paper/40">Result</div>
              <div className="display text-7xl" style={{ color: r.number === 0 ? '#7ccf3f' : RED.has(r.number) ? '#ff5a3a' : '#ece8df' }}>{r.number}</div>
            </div>
          )}
          <Tape className="absolute left-4 top-4 max-w-[40%] !justify-start" items={history.map((h) => ({ ...h, label: h.label }))} />
        </div>

        <div className="overflow-x-auto border-t border-paper/10 p-2" data-lenis-prevent>
          <div className="grid min-w-[640px] grid-cols-[48px_repeat(12,1fr)_56px] gap-px">
            <BetSpot id="n0" bets={chips.bets} place={chips.place} disabled={busy} win={win('n0')} className="row-span-3 border-paper/10">
              <div className="grid h-full place-items-center"><span className="num grid h-9 w-9 place-items-center rounded-full font-bold" style={{ background: colorOf(0) }}>0</span></div>
            </BetSpot>
            {[3, 2, 1].map((row) => (
              <div key={row} className="contents">
                {Array.from({ length: 12 }, (_, c) => numberSpot(c * 3 + row))}
                <BetSpot id={`c${row}`} bets={chips.bets} place={chips.place} disabled={busy} win={win(`c${row}`)} className="h-12 border-paper/10">
                  <div className="label grid h-full place-items-center text-paper/60">2:1</div>
                </BetSpot>
              </div>
            ))}
            <div />
            {[1, 2, 3].map((d) => (
              <BetSpot key={d} id={`d${d}`} bets={chips.bets} place={chips.place} disabled={busy} win={win(`d${d}`)} className="col-span-4 h-11 border-paper/10">
                <div className="label grid h-full place-items-center">{d === 1 ? '1st 12' : d === 2 ? '2nd 12' : '3rd 12'}</div>
              </BetSpot>
            ))}
            <div />
            <div />
            {[
              ['low', '1–18'], ['even', 'Even'], ['red', 'Red'], ['black', 'Black'], ['odd', 'Odd'], ['high', '19–36'],
            ].map(([k, l]) => (
              <BetSpot key={k} id={k} bets={chips.bets} place={chips.place} disabled={busy} win={win(k)} className="col-span-2 h-11 border-paper/10">
                <div className="label grid h-full place-items-center">
                  {k === 'red' || k === 'black' ? <span className="h-4 w-7 rotate-45 rounded-[2px]" style={{ background: k === 'red' ? '#c8321c' : '#141417', outline: '1px solid rgba(236,232,223,.3)' }} /> : l}
                </div>
              </BetSpot>
            ))}
            <div />
          </div>
        </div>
        <ResultBand
          show={show && !!r}
          tone={r && r.payout > r.amount ? 'win' : r && r.payout > 0 ? 'push' : 'lose'}
          title={r ? `${r.number} ${r.color}` : ''}
          sub={r ? `paid ${fmt(r.payout)} on ${fmt(r.amount)}` : ''}
          onClose={() => setShow(false)}
          className="top-[30%]"
        />
      </div>
    </GameShell>
  );
}
