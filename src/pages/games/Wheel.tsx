import { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { ORIGINALS } from '@/lib/games';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { burst } from '@/lib/fx';
import { showBigWin } from '@/components/BigWin';

const meta = ORIGINALS.find((g) => g.id === 'wheel')!;
type Risk = 'low' | 'medium' | 'high';
type Tables = Record<Risk, Record<string, number[]>>;
const PALETTE: Record<string, string> = { '0': '#2a2350', '1.2': '#22d3ee', '1.5': '#3dffa2', '1.9': '#a3ff12', '2': '#ffd34d', '3': '#ff2bd6' };
const colorFor = (m: number) => PALETTE[String(m)] ?? '#ff2bd6';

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
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier);
      else if (r.multiplier >= 1) { sfx.win(); burst(0.6, 0.4, 0.8); }
      else sfx.lose();
    } finally {
      setBusy(false);
    }
  };

  const S = 440, C = S / 2, R = 200, R2 = 150;
  const seg = (Math.PI * 2) / segments;
  return (
    <GameShell
      id="wheel"
      title="Wheel"
      emoji={meta.emoji}
      from={meta.from}
      to={meta.to}
      info={<p>Choose risk and number of segments, then spin. The segment under the pointer decides your multiplier. High risk has a single jackpot segment worth ≈ segments × 0.99.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label>Risk</Label>
            <Segmented value={risk} onChange={setRisk} disabled={busy} options={(['low', 'medium', 'high'] as Risk[]).map((r) => ({ value: r, label: r }))} />
          </div>
          <div>
            <Label>Segments</Label>
            <Segmented size="sm" value={segments} onChange={setSegments} disabled={busy} options={[10, 20, 30, 40, 50].map((n) => ({ value: n, label: n }))} />
          </div>
          <Button size="xl" className="w-full" onClick={spin} loading={busy}>
            Spin wheel 🎡
          </Button>
        </>
      }
    >
      <div className="flex h-full min-h-[460px] flex-col items-center justify-center gap-6 p-6">
        <div className="relative" style={{ perspective: 1100 }}>
          <motion.div initial={{ rotateX: 60, scale: 0.6, opacity: 0 }} animate={{ rotateX: 22, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 80, damping: 14 }} className="relative preserve-3d">
            <div className="absolute inset-[-24px] rounded-full bg-[conic-gradient(from_0deg,#ff2bd6,#8b5cf6,#22d3ee,#a3ff12,#ffd34d,#ff2bd6)] opacity-50 blur-2xl" />
            <svg viewBox={`0 0 ${S} ${S}`} className="relative h-[min(78vw,440px)] w-[min(78vw,440px)] drop-shadow-[0_30px_40px_rgba(0,0,0,.6)]">
              <defs>
                <radialGradient id="hub" cx="40%" cy="35%">
                  <stop offset="0%" stopColor="#fff" />
                  <stop offset="40%" stopColor="#c4b5fd" />
                  <stop offset="100%" stopColor="#4c1d95" />
                </radialGradient>
              </defs>
              <circle cx={C} cy={C} r={R + 14} fill="#0a0717" stroke="#ffffff22" strokeWidth={2} />
              {Array.from({ length: 24 }).map((_, i) => {
                const a = (i / 24) * Math.PI * 2;
                return (
                  <motion.circle key={i} cx={C + (R + 7) * Math.sin(a)} cy={C - (R + 7) * Math.cos(a)} r={3} fill="#ffd34d" animate={{ opacity: busy ? [0.2, 1, 0.2] : 0.8 }} transition={{ duration: 0.5, repeat: Infinity, delay: (i % 4) * 0.12 }} />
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
              <circle cx={C} cy={C} r={R2 - 6} fill="#0a0717" stroke="#ffffff14" />
              <circle cx={C} cy={C} r={58} fill="url(#hub)" />
              <text x={C} y={C + 10} textAnchor="middle" className="font-display" fontSize={30} fontWeight={900} fill="#1e1b4b">
                {landed ? `${landed.mult}×` : 'z'}
              </text>
            </svg>
            {/* pointer */}
            <div className="absolute left-1/2 top-[-6px] -translate-x-1/2">
              <motion.div animate={busy ? { rotate: [-10, 6, -10] } : { rotate: 0 }} transition={{ duration: 0.12, repeat: busy ? Infinity : 0 }} style={{ transformOrigin: 'top center' }}>
                <div className="h-0 w-0 border-x-[16px] border-t-[30px] border-x-transparent border-t-white drop-shadow-[0_0_12px_#ff2bd6]" />
              </motion.div>
            </div>
          </motion.div>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {legend.map(([m, n]) => (
            <div key={m} className={cn('flex items-center gap-2 rounded-xl px-3 py-1.5 ring-1 ring-white/10', landed?.mult === m ? 'bg-white/15' : 'bg-white/5')}>
              <span className="h-3 w-3 rounded-full" style={{ background: colorFor(m), boxShadow: `0 0 8px ${colorFor(m)}` }} />
              <span className="font-mono text-sm font-bold">{m.toFixed(2)}×</span>
              <span className="text-xs text-white/40">{((n / segments) * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
        {landed && <div className={cn('font-display text-2xl font-black', landed.mult >= 1 ? 'text-win' : 'text-white/40')}>{landed.mult >= 1 ? `+${fmt(landed.payout)}` : 'No win'}</div>}
      </div>
    </GameShell>
  );
}
