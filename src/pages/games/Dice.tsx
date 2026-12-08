import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { ArrowLeftRight } from 'lucide-react';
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

const meta = ORIGINALS.find((g) => g.id === 'dice')!;

export default function Dice() {
  const [amount, setAmount] = useBetAmount('dice', 1);
  const [target, setTarget] = useState(50);
  const [mode, setMode] = useState<'over' | 'under'>('over');
  const [busy, setBusy] = useState(false);
  const [roll, setRoll] = useState<null | { roll: number; win: boolean; id: number }>(null);
  const [history, setHistory] = useState<{ roll: number; win: boolean; id: number }[]>([]);
  const setBalance = useStore((s) => s.setBalance);

  const chance = mode === 'over' ? 100 - target : target;
  const mult = Math.floor((99 / chance) * 100) / 100;

  const play = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    sfx.bet();
    try {
      const r = await api('/games/dice', { body: { amount, target, mode } });
      const entry = { roll: r.roll, win: r.win, id: r.betId };
      setRoll(entry);
      for (let i = 0; i < 6; i++) setTimeout(sfx.tick, i * 60);
      setTimeout(() => {
        setBalance(r.balance);
        setHistory((h) => [entry, ...h].slice(0, 12));
        if (r.win) {
          sfx.win();
          if (r.multiplier >= 5) burst(0.6, 0.4, 0.8);
        } else sfx.lose();
        setBusy(false);
      }, 480);
    } catch {
      setBusy(false);
    }
  };

  const winFrom = mode === 'over' ? target : 0;
  const winTo = mode === 'over' ? 100 : target;

  return (
    <GameShell
      id="dice"
      title="Dice"
      emoji={meta.emoji}
      from={meta.from}
      to={meta.to}
      info={<p>A number between 0.00 and 100.00 is rolled. Choose a target and whether the roll must land <b>over</b> or <b>under</b> it. Payout = 99 / win chance.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label>Direction</Label>
            <Segmented value={mode} onChange={setMode} disabled={busy} options={[{ value: 'under', label: 'Roll under' }, { value: 'over', label: 'Roll over' }]} />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { l: 'Multiplier', v: `${mult.toFixed(2)}×` },
              { l: 'Win chance', v: `${chance.toFixed(2)}%` },
              { l: 'Profit', v: fmt(amount * (mult - 1)) },
            ].map((x) => (
              <div key={x.l} className="rounded-xl bg-ink-950/60 p-2 ring-1 ring-white/5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/40">{x.l}</div>
                <div className="font-mono text-sm font-bold">{x.v}</div>
              </div>
            ))}
          </div>
          <Button size="xl" className="w-full" onClick={play} loading={busy}>
            Roll dice
          </Button>
        </>
      }
    >
      <div className="flex h-full min-h-[460px] flex-col items-center justify-center gap-10 p-6 md:p-12">
        {/* history */}
        <div className="flex h-9 w-full justify-end gap-1.5 overflow-hidden">
          <AnimatePresence initial={false}>
            {history.map((h) => (
              <motion.span
                layout
                key={h.id}
                initial={{ opacity: 0, x: -30, scale: 0.5 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                className={cn('rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold', h.win ? 'bg-win/15 text-win ring-1 ring-win/30' : 'bg-white/5 text-white/50')}
              >
                {h.roll.toFixed(2)}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>

        {/* big number */}
        <motion.div
          key={roll?.id ?? 0}
          initial={{ rotateX: -90, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 14 }}
          style={{ transformPerspective: 600 }}
          className={cn('font-display text-7xl font-black tabular md:text-9xl', !roll ? 'text-white/15' : roll.win ? 'text-win [text-shadow:0_0_50px_#3dffa2]' : 'text-neon-red [text-shadow:0_0_50px_#ff3d6e]')}
        >
          <NumberFlow value={roll?.roll ?? 50} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
        </motion.div>

        {/* slider track */}
        <div className="relative w-full max-w-2xl">
          <div className="mb-3 flex justify-between px-1 font-mono text-xs text-white/40">
            {[0, 25, 50, 75, 100].map((n) => <span key={n}>{n}</span>)}
          </div>
          <div className="relative rounded-2xl bg-ink-950/80 p-3 ring-1 ring-white/10 shadow-[inset_0_2px_10px_#0008]">
            <div className="relative h-3 overflow-hidden rounded-full bg-neon-red/70 shadow-[0_0_20px_#ff3d6e66]">
              <motion.div
                className="absolute inset-y-0 bg-win shadow-[0_0_20px_#3dffa2]"
                animate={{ left: `${winFrom}%`, width: `${winTo - winFrom}%` }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              />
            </div>
            <input
              type="range"
              min={2}
              max={98}
              step={1}
              value={target}
              disabled={busy}
              onChange={(e) => { setTarget(Number(e.target.value)); sfx.tick(); }}
              className="neon-range absolute inset-x-3 top-1/2 -translate-y-1/2"
              style={{ width: 'calc(100% - 24px)' }}
            />
            {/* roll marker */}
            <AnimatePresence>
              {roll && (
                <motion.div
                  key={roll.id}
                  initial={{ left: '50%', y: -10, opacity: 0, rotate: 0 }}
                  animate={{ left: `${roll.roll}%`, y: -46, opacity: 1, rotate: 360 }}
                  transition={{ type: 'spring', stiffness: 120, damping: 14 }}
                  className="pointer-events-none absolute top-0 -translate-x-1/2"
                >
                  <div className={cn('grid h-11 w-11 place-items-center rounded-xl font-mono text-[11px] font-black text-ink-950 shadow-lg', roll.win ? 'bg-win shadow-win/50' : 'bg-neon-red text-white shadow-neon-red/50')} style={{ clipPath: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)' }}>
                    {roll.roll.toFixed(1)}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-4 flex items-center justify-center gap-3">
            <span className="font-mono text-sm text-white/50">Target</span>
            <span className="rounded-lg bg-white/5 px-3 py-1 font-mono text-lg font-bold">{target.toFixed(2)}</span>
            <button
              disabled={busy}
              onClick={() => { setMode((m) => (m === 'over' ? 'under' : 'over')); setTarget((t) => 100 - t); sfx.click(); }}
              className="grid h-9 w-9 place-items-center rounded-lg bg-white/5 ring-1 ring-white/10 hover:bg-white/10"
            >
              <ArrowLeftRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
