import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { fx } from '@/three/fxBus';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { showBigWin } from '@/components/BigWin';

type Risk = 'low' | 'medium' | 'high';
type Tables = Record<string, Record<Risk, { multipliers: number[] }>>;
type Ball = { id: number; path: number[]; start: number; seg: number; jitter: number[]; done: boolean; slot: number; payout: number; mult: number; amount: number; trail: [number, number][] };

const SEG_MS = 105;

function bucketColor(i: number, n: number) {
  const d = Math.abs(i - n / 2) / (n / 2);
  if (d > 0.85) return '#ff4d2d';
  if (d > 0.6) return '#ff8a3d';
  if (d > 0.35) return '#e6c27a';
  if (d > 0.15) return '#ece8df';
  return '#3a3a44';
}

export default function Plinko() {
  const [amount, setAmount] = useBetAmount('plinko', 1);
  const [rows, setRows] = useState(16);
  const [risk, setRisk] = useState<Risk>('medium');
  const [tables, setTables] = useState<Tables | null>(null);
  const [hits, setHits] = useState<{ id: number; slot: number }[]>([]);
  const [history, setHistory] = useState<{ id: number; mult: number }[]>([]);
  const [inFlight, setInFlight] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const balls = useRef<Ball[]>([]);
  const pegFlash = useRef<Map<string, number>>(new Map());
  const raf = useRef(0);
  const [size, setSize] = useState({ w: 700, h: 520 });
  const setBalance = useStore((s) => s.setBalance);

  useEffect(() => {
    api<Tables>('/games/plinko/table', { silent: true }).then(setTables).catch(() => {});
  }, []);
  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: Math.min(560, Math.max(380, e.contentRect.width * 0.78)) }));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const mults = tables?.[rows]?.[risk].multipliers ?? [];
  const topPad = 30;
  const spacing = Math.min(size.w / (rows + 2.2), (size.h - topPad - 60) / (rows + 0.5));
  const cx = size.w / 2;
  const pegPos = (r: number, j: number) => ({ x: cx + (j - (r + 2) / 2) * spacing, y: topPad + r * spacing });
  const bucketY = topPad + rows * spacing;

  const draw = useCallback(
    (now: number) => {
      const c = canvas.current;
      if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(size.w * dpr)) {
        c.width = Math.round(size.w * dpr);
        c.height = Math.round(size.h * dpr);
      }
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, size.w, size.h);
      const pr = Math.max(2.2, spacing * 0.1);
      for (let r = 0; r < rows; r++) {
        for (let j = 0; j < r + 3; j++) {
          const { x, y } = pegPos(r, j);
          const f = pegFlash.current.get(`${r}:${j}`);
          const k = f ? Math.max(0, 1 - (now - f) / 350) : 0;
          if (k > 0) {
            g.fillStyle = `rgba(212,255,58,${0.3 * k})`;
            g.beginPath();
            g.arc(x, y, pr * (2 + 2 * k), 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = k > 0 ? '#d4ff3a' : 'rgba(236,232,223,.6)';
          g.beginPath();
          g.arc(x, y, pr, 0, Math.PI * 2);
          g.fill();
        }
      }
      const br = Math.max(4, spacing * 0.22);
      let active = false;
      for (const b of balls.current) {
        if (b.done) continue;
        active = true;
        const tAll = (now - b.start) / SEG_MS;
        const seg = Math.floor(tAll);
        const t = tAll - seg;
        // position before row `seg`
        const offs = (s: number) => b.path.slice(0, s).reduce((a, d) => a + (d ? 0.5 : -0.5), 0);
        if (seg > rows) {
          b.done = true;
          setHits((h) => [...h, { id: b.id, slot: b.slot }]);
          setTimeout(() => setHits((h) => h.filter((x) => x.id !== b.id)), 500);
          setHistory((h) => [{ id: b.id, mult: b.mult }, ...h].slice(0, 10));
          setInFlight((n) => n - 1);
          const u = useStore.getState().user;
          if (u) setBalance(u.balance + b.payout);
          if (b.mult >= 10) showBigWin(b.payout, b.mult, 'Plinko');
          else if (b.mult >= 1) {
            sfx.coin();
            const rect = canvas.current?.getBoundingClientRect();
            if (rect) fx.coins(rect.left + cx + (b.slot - rows / 2) * spacing, rect.top + bucketY, Math.min(30, Math.round(4 + b.mult * 3)), 0.8);
          } else sfx.tick();
          continue;
        }
        if (seg > b.seg) {
          b.seg = seg;
          if (seg >= 1) {
            const row = seg - 1;
            pegFlash.current.set(`${row}:${Math.round(offs(row) + (row + 2) / 2)}`, now);
            sfx.peg();
          }
        }
        const x0 = cx + offs(Math.max(0, seg - 1)) * spacing;
        const x1 = cx + offs(seg) * spacing;
        const contact = spacing * 0.32;
        const y0 = topPad + (seg - 1) * spacing - contact;
        const y1 = topPad + seg * spacing - contact;
        const x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * (b.jitter[seg] ?? 0) * spacing * 0.08;
        const y = y0 + (y1 - y0) * (t * t) - (seg > 0 ? Math.sin(t * Math.PI) * spacing * 0.35 : 0);
        b.trail.push([x, y]);
        if (b.trail.length > 14) b.trail.shift();
        for (let k = 0; k < b.trail.length; k++) {
          const [tx, ty] = b.trail[k];
          g.fillStyle = `rgba(212,255,58,${(k / b.trail.length) * 0.35})`;
          g.beginPath();
          g.arc(tx, ty, br * (0.3 + (k / b.trail.length) * 0.6), 0, Math.PI * 2);
          g.fill();
        }
        const grad = g.createRadialGradient(x - br * 0.3, y - br * 0.3, 1, x, y, br);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#e8ff9a');
        grad.addColorStop(1, '#d4ff3a');
        g.shadowColor = '#d4ff3a';
        g.shadowBlur = 18;
        g.fillStyle = grad;
        g.beginPath();
        g.arc(x, y, br, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
      }
      balls.current = balls.current.filter((b) => !b.done);
      const flashing = [...pegFlash.current.values()].some((f) => now - f < 350);
      if (active || flashing) raf.current = requestAnimationFrame(draw);
      else raf.current = 0;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size, rows, spacing]
  );

  useEffect(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf.current);
  }, [draw]);

  const drop = async () => {
    if (!requireLogin()) return;
    const u = useStore.getState().user!;
    if (u.balance < amount) return sfx.lose();
    sfx.bet();
    setInFlight((n) => n + 1);
    try {
      const r = await api('/games/plinko', { body: { amount, rows, risk } });
      setBalance(useStore.getState().user!.balance - amount);
      balls.current.push({ id: r.betId, path: r.path, start: performance.now(), seg: -1, jitter: r.path.map(() => Math.random() * 2 - 1), done: false, slot: r.slot, payout: r.payout, mult: r.multiplier, amount, trail: [] });
      if (!raf.current) raf.current = requestAnimationFrame(draw);
    } catch {
      setInFlight((n) => n - 1);
    }
  };

  useEffect(() => {
    if (inFlight === 0) useStore.getState().refresh().catch(() => {});
  }, [inFlight]);

  const bw = spacing * 0.92;
  return (
    <GameShell
      id="plinko"
      info={<p>Drop a ball through the peg pyramid. At each peg it bounces left or right (50/50). The bucket it lands in sets your multiplier — edges pay the most. Drop as many balls as you want at once.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} />
          <div>
            <Label index="02">Risk</Label>
            <Segmented value={risk} onChange={setRisk} disabled={inFlight > 0} options={(['low', 'medium', 'high'] as Risk[]).map((r) => ({ value: r, label: r }))} />
          </div>
          <div>
            <Label index="03">Rows</Label>
            <Segmented value={rows} onChange={setRows} disabled={inFlight > 0} options={[8, 12, 16].map((r) => ({ value: r, label: r }))} />
          </div>
          <Button size="xl" className="w-full" onClick={drop} data-cursor="DROP" label={inFlight > 0 ? `Drop · ${inFlight} live` : 'Drop ball'} />
          <p className="label text-center text-paper/35">Spam it — balls fall in parallel</p>
        </>
      }
    >
      <div className="relative p-4 md:p-6">
        <div className="absolute right-4 top-4 z-10 flex flex-col gap-1">
          <AnimatePresence initial={false}>
            {history.map((h) => (
              <motion.span layout key={h.id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className={cn('num px-2 py-1 text-center text-[11px] font-semibold', h.mult >= 1 ? 'bg-acid text-ink-0' : 'border border-paper/12 text-paper/45')}>
                {h.mult}×
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        <div ref={wrap} className="relative mx-auto w-full max-w-[760px]" style={{ height: size.h }}>
          <canvas ref={canvas} style={{ width: size.w, height: size.h }} className="absolute inset-0" />
          {mults.map((m, i) => {
            const hit = hits.some((h) => h.slot === i);
            return (
              <motion.div
                key={`${rows}-${risk}-${i}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: hit ? 8 : 0, scale: hit ? 1.12 : 1 }}
                transition={{ type: 'spring', stiffness: 600, damping: 15, delay: hit ? 0 : i * 0.015 }}
                className="num absolute grid place-items-center rounded-[2px] font-bold text-ink-0"
                style={{
                  left: cx + (i - rows / 2) * spacing - bw / 2,
                  top: bucketY,
                  width: bw,
                  height: Math.max(22, spacing * 0.8),
                  fontSize: Math.max(8, Math.min(13, spacing * 0.3)),
                  background: bucketColor(i, rows),
                  color: bucketColor(i, rows) === '#3a3a44' ? '#ece8df' : '#08080a',
                  boxShadow: hit ? `0 0 26px ${bucketColor(i, rows)}` : `0 4px 0 #0008`,
                }}
              >
                {m >= 100 ? Math.round(m) : m}
              </motion.div>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
