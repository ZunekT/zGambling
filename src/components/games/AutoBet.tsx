import { useCallback, useRef, useState } from 'react';
import { Label } from '../ui/BetInput';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { cn, fmt, sleep } from '@/lib/utils';

export type AutoOpts = {
  count: number; stopProfit: number; stopLoss: number; onWin: number; onLoss: number;
  /** cap on the stake progression, as a multiple of the base stake (0 = no cap) */
  maxMul: number;
  /** stop after a single round nets at least this much (0 = never) */
  stopOnWin: number;
};

/**
 * Generic autobet loop: play() resolves to the round's net profit (or null to abort).
 * Optional stake progression on win/loss (percent), stops on profit/loss limits.
 */
export function useAutoBet(play: (stakeMul: number) => Promise<number | null>) {
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [net, setNet] = useState(0);
  const [curve, setCurve] = useState<number[]>([]);
  const [mulNow, setMulNow] = useState(1);
  const [reason, setReason] = useState('');
  const stop = useRef(false);
  const run = useCallback(
    async (o: AutoOpts) => {
      stop.current = false;
      setRunning(true);
      setDone(0);
      setNet(0);
      setCurve([]);
      setMulNow(1);
      setReason('');
      let total = 0;
      let mul = 1;
      let why = '';
      for (let i = 0; o.count === 0 || i < o.count; i++) {
        if (stop.current) {
          why = 'stopped';
          break;
        }
        const p = await play(mul);
        if (p === null) {
          why = 'round refused';
          break;
        }
        total += p;
        setDone(i + 1);
        setNet(total);
        setCurve((c) => [...c, total].slice(-120));
        mul = p > 0 ? (o.onWin ? mul * (1 + o.onWin / 100) : 1) : o.onLoss ? mul * (1 + o.onLoss / 100) : 1;
        if (o.maxMul > 0) mul = Math.min(mul, o.maxMul);
        setMulNow(mul);
        if (o.stopOnWin > 0 && p >= o.stopOnWin) {
          why = 'big win';
          break;
        }
        if (o.stopProfit > 0 && total >= o.stopProfit) {
          why = 'profit target';
          break;
        }
        if (o.stopLoss > 0 && -total >= o.stopLoss) {
          why = 'loss limit';
          break;
        }
        await sleep(160);
      }
      setReason(why || 'all bets placed');
      setRunning(false);
    },
    [play]
  );
  return { running, done, net, curve, mulNow, reason, run, stop: () => (stop.current = true) };
}

export function AutoPanel({ auto, disabled }: { auto: ReturnType<typeof useAutoBet>; disabled?: boolean }) {
  const [o, setO] = useState<AutoOpts>({ count: 25, stopProfit: 0, stopLoss: 0, onWin: 0, onLoss: 0, maxMul: 0, stopOnWin: 0 });
  const f = (k: keyof AutoOpts, label: string, suffix = '') => (
    <label className="block">
      <span className="label text-paper/40">{label}</span>
      <div className="mt-1 flex h-10 items-center rounded-[3px] border border-paper/12 bg-ink-0/70 px-2 focus-within:border-acid">
        <input inputMode="decimal" disabled={auto.running} value={o[k]} onChange={(e) => setO({ ...o, [k]: Number(e.target.value.replace(',', '.')) || 0 })} className="num w-full bg-transparent text-sm outline-none" />
        {suffix && <span className="label text-paper/35">{suffix}</span>}
      </div>
    </label>
  );
  return (
    <div className="space-y-3">
      <div>
        <Label index="A">Number of bets</Label>
        <Segmented size="sm" value={o.count} onChange={(count) => setO({ ...o, count })} disabled={auto.running} options={[10, 25, 100, 0].map((n) => ({ value: n, label: n === 0 ? '∞' : n }))} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {f('onWin', 'On win +', '%')}
        {f('onLoss', 'On loss +', '%')}
        {f('stopProfit', 'Stop profit')}
        {f('stopLoss', 'Stop loss')}
        {f('stopOnWin', 'Stop on a win of')}
        {f('maxMul', 'Max stake (× base)')}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[
          { l: 'Flat', v: { onWin: 0, onLoss: 0, maxMul: 0 } },
          { l: 'Double on loss', v: { onWin: 0, onLoss: 100, maxMul: 16 } },
          { l: 'Ride wins', v: { onWin: 50, onLoss: 0, maxMul: 8 } },
        ].map((p) => (
          <button key={p.l} disabled={auto.running} onClick={() => setO({ ...o, ...p.v })} className="label rounded-[2px] border border-paper/12 px-2 py-1 text-[9px] text-paper/55 transition hover:border-acid hover:text-acid disabled:opacity-40">
            {p.l}
          </button>
        ))}
      </div>
      {auto.running || auto.done > 0 ? (
        <div className="border-y border-paper/10 py-2">
          <div className="label flex justify-between text-paper/50">
            <span>{auto.done} bets{auto.running && auto.mulNow !== 1 ? ` · next ×${auto.mulNow.toFixed(2)}` : !auto.running && auto.reason ? ` · ${auto.reason}` : ''}</span>
            <span className={cn(auto.net >= 0 ? 'text-acid' : 'text-ember')}>{auto.net >= 0 ? '+' : ''}{fmt(auto.net)}</span>
          </div>
          {auto.curve.length > 1 && <MiniCurve values={auto.curve} />}
        </div>
      ) : null}
      {auto.running ? (
        <Button size="xl" variant="ember" className="w-full" label="Stop auto" onClick={auto.stop} />
      ) : (
        <Button size="xl" className="w-full" disabled={disabled} label="Start auto" onClick={() => auto.run(o)} />
      )}
    </div>
  );
}

/** Running net of an autobet session, zero line dashed. */
function MiniCurve({ values, w = 280, h = 40 }: { values: number[]; w?: number; h?: number }) {
  const pts = [0, ...values];
  const lo = Math.min(0, ...pts);
  const hi = Math.max(0, ...pts);
  const span = hi - lo || 1;
  const x = (i: number) => (i / (pts.length - 1)) * w;
  const y = (v: number) => h - 3 - ((v - lo) / span) * (h - 6);
  const up = pts[pts.length - 1] >= 0;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="mt-2 block h-10 w-full">
      <line x1="0" x2={w} y1={y(0)} y2={y(0)} stroke="rgba(236,232,223,.18)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      <path d={pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke={up ? '#d4ff3a' : '#ff4d2d'} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
