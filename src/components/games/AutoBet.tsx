import { useCallback, useRef, useState } from 'react';
import { Label } from '../ui/BetInput';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { cn, fmt, sleep } from '@/lib/utils';

export type AutoOpts = { count: number; stopProfit: number; stopLoss: number; onWin: number; onLoss: number };

/**
 * Generic autobet loop: play() resolves to the round's net profit (or null to abort).
 * Optional stake progression on win/loss (percent), stops on profit/loss limits.
 */
export function useAutoBet(play: (stakeMul: number) => Promise<number | null>) {
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [net, setNet] = useState(0);
  const stop = useRef(false);
  const run = useCallback(
    async (o: AutoOpts) => {
      stop.current = false;
      setRunning(true);
      setDone(0);
      setNet(0);
      let total = 0;
      let mul = 1;
      for (let i = 0; o.count === 0 || i < o.count; i++) {
        if (stop.current) break;
        const p = await play(mul);
        if (p === null) break;
        total += p;
        setDone(i + 1);
        setNet(total);
        mul = p > 0 ? (o.onWin ? mul * (1 + o.onWin / 100) : 1) : o.onLoss ? mul * (1 + o.onLoss / 100) : 1;
        if (o.stopProfit > 0 && total >= o.stopProfit) break;
        if (o.stopLoss > 0 && -total >= o.stopLoss) break;
        await sleep(160);
      }
      setRunning(false);
    },
    [play]
  );
  return { running, done, net, run, stop: () => (stop.current = true) };
}

export function AutoPanel({ auto, disabled }: { auto: ReturnType<typeof useAutoBet>; disabled?: boolean }) {
  const [o, setO] = useState<AutoOpts>({ count: 25, stopProfit: 0, stopLoss: 0, onWin: 0, onLoss: 0 });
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
      </div>
      {auto.running || auto.done > 0 ? (
        <div className="label flex justify-between border-y border-paper/10 py-2 text-paper/50">
          <span>{auto.done} bets</span>
          <span className={cn(auto.net >= 0 ? 'text-acid' : 'text-ember')}>{auto.net >= 0 ? '+' : ''}{fmt(auto.net)}</span>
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
