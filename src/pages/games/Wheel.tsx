import { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Risk = 'low' | 'medium' | 'high';
type Tables = Record<Risk, Record<string, number[]>>;
const PALETTE: Record<string, string> = { '0': '#1d1d22', '1.2': '#ece8df', '1.5': '#b9d6ff', '1.9': '#e6c27a', '2': '#ff8a3d', '3': '#ff4d2d' };
const colorFor = (m: number) => PALETTE[String(m)] ?? '#d4ff3a';

function arc(cx: number, cy: number, r: number, r2: number, a0: number, a1: number) {
  const p = (a: number, rr: number) => [cx + rr * Math.sin(a), cy - rr * Math.cos(a)];
  const [x0, y0] = p(a0, r), [x1, y1] = p(a1, r), [x2, y2] = p(a1, r2), [x3, y3] = p(a0, r2);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r2},${r2} 0 ${large} 0 ${x3},${y3} Z`;
}

export default function Wheel() {
  const [amount, setAmount] = useBetAmount('wheel', 1);
  const [risk, setRisk] = useState<Risk>('medium');
  const [segments, setSegments] = useState(30);
  const [tables, setTables] = useState<Tables | null>(null);
  const [busy, setBusy] = useState(false);
  const [landed, setLanded] = useState<null | { index: number; mult: number; payout: number }>(null);
  const rot = useMotionValue(0);
  const tickRef = useRef(0);
  const setBalance = useStore((s) => s.setBalance);

  useEffect(() => {
    api<Tables>('/games/wheel/table', { silent: true }).then(setTables).catch(() => {});
  }, []);
  const segs = tables?.[risk]?.[segments] ?? Array(segments).fill(0);
  const legend = useMemo(() => {
    const m = new Map<number, number>();
    segs.forEach((v) => m.set(v, (m.get(v) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [segs]);

  const spin = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setLanded(null);
    sfx.bet();
    try {
      const r = await api('/games/wheel', { body: { amount, risk, segments } });
      setBalance(useStore.getState().user!.balance - amount);
      const seg = 360 / segments;
      const cur = rot.get();
      const jitter = (Math.random() - 0.5) * seg * 0.6;
      const targetMod = (360 - (r.index + 0.5) * seg + jitter + 3600) % 360;
      const base = cur - (((cur % 360) + 360) % 360);
      const to = base + 360 * 6 + targetMod;
      sfx.whoosh();
      await animate(rot, to, {
        duration: 4.2,
        ease: [0.12, 0.7, 0.08, 1],
        onUpdate: (v) => {
          const k = Math.floor(v / seg);
          if (k !== tickRef.current) {
            tickRef.current = k;
            sfx.tick();
          }
        },
      });
      setLanded({ index: r.index, mult: r.multiplier, payout: r.payout });
      setBalance(r.balance);
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Wheel');
      else if (r.multiplier >= 1) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.45, 26, 1);
        useScene.getState().flash(colorFor(r.multiplier));
      } else sfx.lose();
    } finally {
      setBusy(false);
    }
  };

  const S = 440, C = S / 2, R = 200, R2 = 150;
  const seg = (Math.PI * 2) / segments;
  return (
    <GameShell
      id="wheel"
      info={<p>Choose risk and number of segments, then spin. The segment under the pointer decides your multiplier. High risk has a single jackpot segment worth ≈ segments × 0.99.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label index="02">Risk</Label>
            <Segmented value={risk} onChange={setRisk} disabled={busy} options={(['low', 'medium', 'high'] as Risk[]).map((r) => ({ value: r, label: r }))} />
          </div>
          <div>
            <Label index="03">Segments</Label>
            <Segmented size="sm" value={segments} onChange={setSegments} disabled={busy} options={[10, 20, 30, 40, 50].map((n) => ({ value: n, label: n }))} />
          </div>
          <Button size="xl" className="w-full" onClick={spin} loading={busy} label="Spin" data-cursor="SPIN" />
        </>
      }
    >
      <div className="flex h-full min-h-[460px] flex-col items-center justify-center gap-6 p-6">
        <div className="relative" style={{ perspective: 1100 }}>
          <motion.div initial={{ rotateX: 60, scale: 0.6, opacity: 0 }} animate={{ rotateX: 22, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 80, damping: 14 }} className="relative preserve-3d">
            <div className="absolute inset-[-30px] rounded-full bg-[radial-gradient(circle,rgba(212,255,58,.14),transparent_65%)]" />
            <svg viewBox={`0 0 ${S} ${S}`} className="relative h-[min(78vw,440px)] w-[min(78vw,440px)] drop-shadow-[0_30px_40px_rgba(0,0,0,.6)]">
              <defs>
                <radialGradient id="hub" cx="40%" cy="35%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="45%" stopColor="#c9cbd1" />
                  <stop offset="100%" stopColor="#3a3a44" />
                </radialGradient>
              </defs>
              <circle cx={C} cy={C} r={R + 14} fill="#0b0b0d" stroke="rgba(236,232,223,.18)" strokeWidth={2} />
              {Array.from({ length: 24 }).map((_, i) => {
                const a = (i / 24) * Math.PI * 2;
                return (
                  <motion.circle key={i} cx={C + (R + 7) * Math.sin(a)} cy={C - (R + 7) * Math.cos(a)} r={3} fill="#d4ff3a" animate={{ opacity: busy ? [0.2, 1, 0.2] : 0.5 }} transition={{ duration: 0.5, repeat: Infinity, delay: (i % 4) * 0.12 }} />
                );
              })}
              <motion.g style={{ rotate: rot, originX: '50%', originY: '50%' }}>
                {segs.map((m, i) => (
                  <path
                    key={i}
                    d={arc(C, C, R, R2, i * seg + 0.004, (i + 1) * seg - 0.004)}
                    fill={colorFor(m)}
                    opacity={landed && landed.index !== i ? 0.35 : 1}
                    style={{ transition: 'opacity .4s', filter: landed?.index === i ? `drop-shadow(0 0 12px ${colorFor(m)})` : undefined }}
                  />
                ))}
              </motion.g>
              <circle cx={C} cy={C} r={R2 - 6} fill="#0b0b0d" stroke="rgba(236,232,223,.08)" />
              <circle cx={C} cy={C} r={58} fill="url(#hub)" />
              <text x={C} y={C + 11} textAnchor="middle" fontFamily="Archivo Variable" fontSize={32} fontWeight={850} style={{ fontStretch: '62%' }} fill="#08080a">
                {landed ? `${landed.mult}×` : 'z'}
              </text>
            </svg>
            {/* pointer */}
            <div className="absolute left-1/2 top-[-6px] -translate-x-1/2">
              <motion.div animate={busy ? { rotate: [-10, 6, -10] } : { rotate: 0 }} transition={{ duration: 0.12, repeat: busy ? Infinity : 0 }} style={{ transformOrigin: 'top center' }}>
                <div className="h-0 w-0 border-x-[15px] border-t-[30px] border-x-transparent border-t-acid drop-shadow-[0_6px_8px_rgba(0,0,0,.8)]" />
              </motion.div>
            </div>
          </motion.div>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {legend.map(([m, n]) => (
            <div key={m} className={cn('flex items-center gap-2 border px-3 py-1.5 transition-colors', landed?.mult === m ? 'border-paper bg-paper text-ink-0' : 'border-paper/10')}>
              <span className="h-2.5 w-2.5" style={{ background: colorFor(m) }} />
              <span className="num text-[12px] font-semibold">{m.toFixed(2)}×</span>
              <span className="label opacity-50">{((n / segments) * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
        {landed && <div className={cn('display text-5xl', landed.mult >= 1 ? 'text-acid' : 'text-paper/35')}>{landed.mult >= 1 ? `+${fmt(landed.payout)}` : 'No win'}</div>}
      </div>
    </GameShell>
  );
}
