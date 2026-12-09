import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import SplitFlapText from '@/components/reactbits/SplitFlapText/SplitFlapText';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { sleep } from '@/lib/utils';

export default function Dice() {
  const [amount, setAmount] = useBetAmount('dice', 1);
  const [target, setTarget] = useState(50);
  const [mode, setMode] = useState<'over' | 'under'>('over');
  const [busy, setBusy] = useState(false);
  const [roll, setRoll] = useState<null | { roll: number; win: boolean; id: number }>(null);
  const [history, setHistory] = useState<{ roll: number; win: boolean; id: number }[]>([]);
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const setBalance = useStore((s) => s.setBalance);

  const chance = mode === 'over' ? 100 - target : target;
  const mult = Math.floor((99 / chance) * 100) / 100;
  const winFrom = mode === 'over' ? target : 0;
  const winTo = mode === 'over' ? 100 : target;

  /** One roll; resolves to the round's net (null when it could not be placed) so autobet can chain it. */
  const play = async (stakeMul = 1): Promise<number | null> => {
    if (!requireLogin()) return null;
    setBusy(true);
    sfx.bet();
    try {
      const stake = Math.round(amount * stakeMul * 100) / 100;
      const r = await api('/games/dice', { body: { amount: stake, target, mode } });
      const entry = { roll: r.roll, win: r.win, id: r.betId };
      setRoll(entry);
      const fast = ui === 'auto';
      for (let i = 0; i < (fast ? 4 : 8); i++) setTimeout(sfx.tick, i * 55);
      await sleep(fast ? 320 : 650);
      setBalance(r.balance);
      setHistory((h) => [entry, ...h].slice(0, 14));
      if (r.win) {
        sfx.win();
        if (!fast || r.multiplier >= 5) fx.coins(innerWidth * 0.4, innerHeight * 0.4, Math.min(40, 10 + r.multiplier * 2), 0.9);
      } else sfx.lose();
      return r.payout - r.amount;
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  };
  const auto = useAutoBet(play);
  const locked = busy || auto.running;

  return (
    <GameShell
      id="dice"
      info={<p>A number between 0.00 and 100.00 is rolled. Set a line and choose whether the roll must land over or under it. Payout = 99 ÷ win chance.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={locked} />
          <div>
            <Label index="02">Direction</Label>
            <Segmented value={mode} onChange={(m) => { setMode(m); setTarget((t) => 100 - t); }} disabled={locked} options={[{ value: 'under', label: 'Roll under' }, { value: 'over', label: 'Roll over' }]} />
          </div>
          <div>
            <Stat label="Multiplier" value={`${mult.toFixed(2)}×`} />
            <Stat label="Win chance" value={`${chance.toFixed(2)}%`} />
            <Stat label="Profit on win" value={`+${fmt(amount * (mult - 1))}`} tone="acid" />
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={busy} label="Roll" data-cursor="ROLL" />}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col justify-between p-5 md:p-10">
        <div className="flex h-8 justify-end gap-1.5 overflow-hidden">
          <AnimatePresence initial={false}>
            {history.map((h) => (
              <motion.span layout key={h.id} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} className={cn('num grid place-items-center px-2 text-[11px] font-semibold', h.win ? 'bg-acid text-ink-0' : 'border border-paper/12 text-paper/45')}>
                {h.roll.toFixed(2)}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="label text-paper/40">Result</div>
          <SplitFlapText
            text={(roll?.roll ?? 0).toFixed(2).padStart(6, ' ')}
            loop={false}
            charset=" 0123456789."
            padTo={6}
            fontSize={92}
            tileColor="#141418"
            textColor={!roll ? '#3a3a44' : roll.win ? '#d4ff3a' : '#ff4d2d'}
            tileRadius={3}
            gap={5}
            flipsPerChar={6}
            className="zg-flap"
          />
        </div>

        <div className="mx-auto w-full max-w-3xl">
          <div className="num mb-3 flex justify-between text-[11px] text-paper/35">
            {[0, 25, 50, 75, 100].map((n) => <span key={n}>{n}</span>)}
          </div>
          <div className="relative h-16">
            <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 overflow-hidden bg-ember/80">
              <motion.div className="absolute inset-y-0 bg-acid" animate={{ left: `${winFrom}%`, width: `${winTo - winFrom}%` }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} />
              <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_calc(10%-1px),rgba(8,8,10,.6)_calc(10%-1px)_10%)]" />
            </div>
            <input
              type="range"
              min={2}
              max={98}
              value={target}
              disabled={locked}
              onChange={(e) => { setTarget(Number(e.target.value)); sfx.tick(); }}
              className="range absolute inset-x-0 top-1/2 -translate-y-1/2"
              data-cursor="DRAG"
            />
            <AnimatePresence>
              {roll && (
                <motion.div
                  key={roll.id}
                  initial={{ left: '50%', y: -60, opacity: 0, rotate: -180 }}
                  animate={{ left: `${roll.roll}%`, y: -46, opacity: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 110, damping: 13 }}
                  className="pointer-events-none absolute top-0 -translate-x-1/2"
                >
                  <div className={cn('num grid h-9 w-14 place-items-center text-[12px] font-bold text-ink-0', roll.win ? 'bg-acid' : 'bg-ember')}>{roll.roll.toFixed(2)}</div>
                  <div className={cn('mx-auto h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent', roll.win ? 'border-t-acid' : 'border-t-ember')} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-4 flex items-center justify-center gap-4">
            <span className="label text-paper/40">Line</span>
            <span className="display text-5xl">{target.toFixed(2)}</span>
            <span className="label text-paper/40">roll {mode}</span>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
