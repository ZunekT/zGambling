import { useEffect, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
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

type Risk = 'low' | 'medium' | 'high';
type Line = { x: number; drift: number; gutter?: boolean };
type Row = { key: string; label: string; m: number; p: number };
type R = Settled & { risk: Risk; key: string; label: string; result: 'strike' | 'spare' | 'open'; pins: number; first: number[]; second: number[] | null; line1: Line; line2: Line | null };
const PINS: [number, number][] = [[0, 0], [-0.5, 0.866], [0.5, 0.866], [-1, 1.732], [0, 1.732], [1, 1.732], [-1.5, 2.598], [-0.5, 2.598], [0.5, 2.598], [1.5, 2.598]];
// lane drawing: pins live in the top band of a 400×560 lane, x in feet → px
const px = (x: number) => 200 + x * 72;
const py = (y: number) => 190 - y * 46;

export default function Bowling() {
  const [amount, setAmount] = useBetAmount('bowling', 1);
  const [risk, setRisk] = useState<Risk>('medium');
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const [table, setTable] = useState<Record<Risk, Row[]> | null>(null);
  const [down, setDown] = useState<Set<number>>(new Set());
  const [show, setShow] = useState(false);
  const ball = useAnimationControls();
  const g = useInstant<R>('bowling', 'Bowling');
  useEffect(() => {
    api('/games/bowling/table', { silent: true }).then((t) => setTable(t.risks)).catch(() => {});
  }, []);
  const r = g.last;
  const roll = async (line: Line, t: number) => {
    const end = line.gutter ? Math.sign(line.x) * 2.1 : line.x + line.drift * 3;
    ball.set({ cx: px(line.x * 0.3), cy: 540, r: 22 });
    sfx.whoosh();
    await ball.start({ cx: [px(line.x * 0.3), px(line.x * 0.8), px(end)], cy: [540, 340, py(1.2)], r: [22, 18, 15], transition: { duration: 1.15 * t, ease: 'easeIn' } });
  };
  const play = (stakeMul = 1) =>
    g.play({ amount: Math.round(amount * stakeMul * 100) / 100, risk }, async (res) => {
      const t = ui === 'auto' ? 0.4 : 1;
      setShow(false);
      setDown(new Set());
      await roll(res.line1, t);
      if (res.first.length) sfx.explode();
      setDown(new Set(res.first));
      await sleep(700 * t);
      if (res.second) {
        ball.set({ cx: 200, cy: 600, r: 22 });
        await sleep(250 * t);
        await roll(res.line2!, t);
        if (res.second.length) sfx.explode();
        setDown(new Set([...res.first, ...res.second]));
        await sleep(600 * t);
      }
      setShow(true);
    });
  const auto = useAutoBet(play);
  const rows = table?.[risk] ?? [];
  return (
    <GameShell
      id="bowling"
      info={<p>One frame: up to two balls. Pick the lane — low risk pays something for most frames, high risk only pays for spares and strikes but a strike pays 50×. Pins knocked down across the frame decide the multiplier; every lane returns 99%.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={g.busy || auto.running} />
          <div>
            <Label index="02">Lane</Label>
            <Segmented value={risk} onChange={setRisk} disabled={g.busy || auto.running} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]} />
          </div>
          <div className="space-y-px">
            {rows.filter((x) => x.m > 0).map((x) => (
              <div key={x.key} className={cn('flex justify-between bg-ink-1 px-2 py-1.5 text-[12px]', show && r?.key === x.key && 'bg-acid text-ink-0')}>
                <span>{x.label}</span>
                <span className="num">{x.m}× <span className="opacity-50">{(x.p * 100).toFixed(1)}%</span></span>
              </div>
            ))}
            <div className="label bg-ink-1 px-2 py-1.5 text-paper/40">Fewer pins pay nothing</div>
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} disabled={g.busy} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={g.busy} label="Roll" data-cursor="ROLL" />}
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[600px] items-center justify-center overflow-hidden" style={{ perspective: 900 }}>
        <div style={{ transform: 'rotateX(38deg)', transformOrigin: '50% 80%' }} className="w-[400px] max-w-[94%]">
          <svg viewBox="0 0 400 600" className="w-full drop-shadow-[0_40px_60px_rgba(0,0,0,.8)]">
            <defs>
              <linearGradient id="lane" x1="0" x2="1"><stop offset="0" stopColor="#2b241b" /><stop offset=".5" stopColor="#3a3024" /><stop offset="1" stopColor="#2b241b" /></linearGradient>
              <radialGradient id="bball" cx=".35" cy=".3"><stop offset="0" stopColor="#d4ff3a" /><stop offset=".7" stopColor="#5e7a14" /><stop offset="1" stopColor="#1f2a05" /></radialGradient>
            </defs>
            <rect x="40" y="0" width="320" height="600" fill="url(#lane)" />
            <rect x="0" y="0" width="40" height="600" fill="#101012" />
            <rect x="360" y="0" width="40" height="600" fill="#101012" />
            {Array.from({ length: 16 }).map((_, i) => <line key={i} x1={40 + i * 20} y1="0" x2={40 + i * 20} y2="600" stroke="#000" strokeOpacity=".18" />)}
            {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M${120 + i * 26} 420 l6 -14 l6 14 z`} fill="#ece8df" fillOpacity=".35" />)}
            <line x1="40" y1="560" x2="360" y2="560" stroke="#ff4d2d" strokeWidth="3" />
            {PINS.map(([x, y], i) => {
              const fallen = down.has(i + 1);
              return (
                <motion.g key={i} animate={fallen ? { x: (x >= 0 ? 1 : -1) * (20 + i * 3), y: -30 - y * 4, rotate: (x >= 0 ? 1 : -1) * 80, opacity: 0.25 } : { x: 0, y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 14, delay: fallen ? (2.6 - y) * 0.03 : 0 }} style={{ transformOrigin: `${px(x)}px ${py(y)}px` }}>
                  <g transform={`translate(${px(x)} ${py(y)}) scale(1.7) translate(${-px(x)} ${-py(y)})`}>
                    <ellipse cx={px(x)} cy={py(y) + 4} rx="11" ry="5" fill="#000" fillOpacity=".4" />
                    <path d={`M${px(x) - 8} ${py(y)} q-2 -14 4 -22 q-4 -8 4 -12 q8 4 4 12 q6 8 4 22 z`} fill="#ece8df" stroke="#08080a" strokeWidth="1" />
                    <path d={`M${px(x) - 5} ${py(y) - 18} h10`} stroke="#ff4d2d" strokeWidth="2" />
                  </g>
                </motion.g>
              );
            })}
            <motion.circle animate={ball} initial={{ cx: 200, cy: 600, r: 22 }} fill="url(#bball)" stroke="#08080a" strokeWidth="1.5" />
          </svg>
        </div>
        <div className="absolute left-4 top-4 rounded-[3px] border border-paper/10 bg-ink-0/70 px-3 py-2">
          <div className="label text-paper/40">Pins</div>
          <div className="display text-5xl">{down.size}</div>
        </div>
        <ResultBand show={show && !!r && ui === 'manual'} tone={r && r.multiplier >= 1 ? 'win' : r && r.multiplier > 0 ? 'push' : 'lose'} title={r ? (r.result === 'strike' ? 'Strike' : r.result === 'spare' ? 'Spare' : `${r.pins} pins`) : ''} sub={r ? `${r.multiplier}× · ${fmt(r.payout)}` : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
