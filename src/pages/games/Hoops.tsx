import { useEffect, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { api } from '@/lib/api';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type Shot = { id: string; name: string; ft: number; m: number; p: number };
type R = Settled & { shot: string; made: boolean; style: string; side: number; seed: number };
const HOOP = { x: 300, y: 118 };
// where each shot is taken from on the court drawing
const SPOT: Record<string, [number, number]> = { layup: [380, 190], mid: [230, 250], three: [430, 300], logo: [300, 370], blind: [120, 395] };
const TITLES: Record<string, string> = { swish: 'Swish', bank: 'Off the glass', roll: 'Rolled in', rimout: 'Rim out', brick: 'Brick', airball: 'Airball', board: 'Off the board' };

function path(style: string, side: number, from: [number, number]): { x: number[]; y: number[] } {
  const [sx, sy] = from;
  const H = HOOP;
  const apexY = Math.min(sy, H.y) - 110 - (sy - H.y) * 0.4;
  const ax = (sx + H.x) / 2;
  switch (style) {
    case 'bank':
      return { x: [sx, ax, H.x + side * 26, H.x, H.x], y: [sy, apexY, H.y - 46, H.y, H.y + 70] };
    case 'roll':
      return { x: [sx, ax, H.x + side * 20, H.x - side * 16, H.x + side * 6, H.x], y: [sy, apexY, H.y - 6, H.y - 8, H.y - 4, H.y + 70] };
    case 'rimout':
      return { x: [sx, ax, H.x + side * 20, H.x + side * 70, H.x + side * 110], y: [sy, apexY, H.y - 6, H.y + 20, H.y + 200] };
    case 'brick':
    case 'board':
      return { x: [sx, ax, H.x, H.x + side * 40, H.x + side * 60], y: [sy, apexY, H.y + 4, H.y + 80, H.y + 220] };
    case 'airball':
      return { x: [sx, ax, H.x + side * 14, H.x + side * 24], y: [sy, apexY + 50, H.y + 60, H.y + 240] };
    default:
      return { x: [sx, ax, H.x, H.x], y: [sy, apexY, H.y, H.y + 70] };
  }
}

export default function Hoops() {
  const [amount, setAmount] = useBetAmount('hoops', 1);
  const [shots, setShots] = useState<Shot[]>([]);
  const [shot, setShot] = useState('three');
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const [show, setShow] = useState(false);
  const ball = useAnimationControls();
  const net = useAnimationControls();
  const g = useInstant<R>('hoops', 'Hoops', '#ff4d2d');
  useEffect(() => {
    api('/games/hoops/table', { silent: true }).then((t) => setShots(t.shots)).catch(() => {});
  }, []);
  const cur = shots.find((s) => s.id === shot);
  const r = g.last;
  const play = (stakeMul = 1) =>
    g.play({ amount: Math.round(amount * stakeMul * 100) / 100, shot }, async (res) => {
      setShow(false);
      const p = path(res.style, res.side, SPOT[res.shot]);
      sfx.whoosh();
      const dur = ui === 'auto' ? 0.7 : 1.5;
      await ball.start({ cx: p.x, cy: p.y, r: p.y.map((y) => 13 + (y - 100) * 0.02), transition: { duration: dur, ease: 'easeIn', times: p.x.map((_, i) => i / (p.x.length - 1)) } });
      if (res.made) {
        sfx.gem();
        net.start({ scaleY: [1, 1.35, 0.9, 1], transition: { duration: 0.5 } });
      } else sfx.reelStop();
      setShow(true);
    });
  const auto = useAutoBet(play);
  useEffect(() => {
    const [x, y] = SPOT[shot];
    ball.set({ cx: x, cy: y, r: 15 });
  }, [shot, ball]);
  return (
    <GameShell
      id="hoops"
      info={<p>Pick where you shoot from and take the shot. Close range almost always drops but pays little; a half-court heave pays 10× and the blindfolded shot from the far corner pays 100×. Every range returns 99%.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={g.busy || auto.running} />
          <div>
            <Label index="02">Range</Label>
            <div className="space-y-1">
              {shots.map((s) => (
                <button key={s.id} disabled={g.busy || auto.running} onClick={() => setShot(s.id)} className={cn('flex w-full items-center justify-between rounded-[3px] border px-3 py-2 text-left transition-colors', shot === s.id ? 'border-acid bg-acid/10' : 'border-paper/10 hover:border-paper/30')}>
                  <span className="display text-2xl">{s.name}</span>
                  <span className="label text-paper/50">{s.ft} ft · {(s.p * 100).toFixed(1)}% · <span className="text-paper">{s.m}×</span></span>
                </button>
              ))}
            </div>
          </div>
          <Stat label="Profit on make" value={fmt(amount * ((cur?.m ?? 1) - 1))} tone="acid" />
          {ui === 'auto' ? <AutoPanel auto={auto} disabled={g.busy} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={g.busy} label="Shoot" data-cursor="SHOOT" />}
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] items-center justify-center overflow-hidden">
        <svg viewBox="0 0 600 460" className="h-full max-h-[620px] w-full">
          <defs>
            <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#141417" /><stop offset="1" stopColor="#1d1b17" /></linearGradient>
            <radialGradient id="ballg" cx=".35" cy=".3"><stop offset="0" stopColor="#ffb08a" /><stop offset=".6" stopColor="#ff4d2d" /><stop offset="1" stopColor="#8a2410" /></radialGradient>
          </defs>
          <path d="M40 160 L560 160 L600 460 L0 460 Z" fill="url(#floor)" />
          {Array.from({ length: 12 }).map((_, i) => <path key={i} d={`M${40 + i * 43.3} 160 L${i * 50} 460`} stroke="#ece8df" strokeOpacity=".04" />)}
          <path d="M210 160 L390 160 L420 300 L180 300 Z" fill="#d4ff3a" fillOpacity=".05" stroke="#ece8df" strokeOpacity=".25" />
          <path d="M100 160 C100 330 500 330 500 160" fill="none" stroke="#ece8df" strokeOpacity=".25" />
          <ellipse cx="300" cy="400" rx="70" ry="22" fill="none" stroke="#ece8df" strokeOpacity=".2" />
          <rect x="245" y="40" width="110" height="70" rx="3" fill="#ece8df" fillOpacity=".06" stroke="#ece8df" strokeOpacity=".7" strokeWidth="3" />
          <rect x="280" y="72" width="40" height="30" fill="none" stroke="#ece8df" strokeOpacity=".5" strokeWidth="2" />
          <motion.g animate={net} style={{ transformOrigin: '300px 118px' }}>
            <path d="M282 118 L290 150 L310 150 L318 118" fill="none" stroke="#ece8df" strokeOpacity=".6" strokeWidth="1.5" />
            <path d="M286 128 L314 128 M289 140 L311 140" stroke="#ece8df" strokeOpacity=".4" />
          </motion.g>
          <ellipse cx={HOOP.x} cy={HOOP.y} rx="20" ry="5" fill="none" stroke="#ff4d2d" strokeWidth="3.5" />
          {shots.map((s) => {
            const [x, y] = SPOT[s.id];
            return (
              <g key={s.id} opacity={shot === s.id ? 1 : 0.35}>
                <circle cx={x} cy={y + 18} r="9" fill="none" stroke={shot === s.id ? '#d4ff3a' : '#ece8df'} strokeWidth="2" />
                <text x={x} y={y + 40} textAnchor="middle" fontSize="11" fill="#ece8df" fontFamily="Martian Mono Variable">{s.m}×</text>
              </g>
            );
          })}
          <motion.circle animate={ball} initial={{ cx: SPOT.three[0], cy: SPOT.three[1], r: 15 }} fill="url(#ballg)" stroke="#08080a" strokeWidth="1.5" />
        </svg>
        <ResultBand show={show && !!r && ui === 'manual'} tone={r?.made ? 'win' : 'lose'} title={r ? TITLES[r.style] ?? (r.made ? 'Bucket' : 'Miss') : ''} sub={r ? (r.made ? `${r.multiplier}× · +${fmt(r.payout)}` : 'no good') : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
