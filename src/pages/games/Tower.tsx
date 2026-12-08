import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { Icon } from '@/components/ui/Icons';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { api } from '@/lib/api';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Diff = 'easy' | 'medium' | 'hard' | 'expert' | 'master';
type Table = Record<Diff, { cols: number; bombs: number; levels: number; multipliers: number[] }>;
type R = { active: boolean; amount: number; difficulty: Diff; level: number; picks: number[]; cols: number; levels: number; multiplier: number; next: number | null; bombs: number[][]; lost: boolean; payout?: number; balance?: number };

export default function Tower() {
  const [amount, setAmount] = useBetAmount('tower', 1);
  const [diff, setDiff] = useState<Diff>('medium');
  const [table, setTable] = useState<Table | null>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    api('/games/tower/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const round = useRound<R>('tower', (r) => {
    setShow(true);
    if (r.lost) {
      sfx.explode();
      useScene.getState().flash('#ff4d2d');
    } else {
      sfx.win();
      if (r.multiplier >= 10) showBigWin(r.payout ?? 0, r.multiplier, 'Tower');
      else fx.coins(innerWidth * 0.4, innerHeight * 0.4, 30, 1.1);
    }
  });
  const { state, playing, busy } = round;
  useEffect(() => {
    if (state?.difficulty) setDiff(state.difficulty);
  }, [state?.difficulty]);
  const cfg = table?.[state?.difficulty ?? diff];
  const cols = state?.cols ?? cfg?.cols ?? 3;
  const levels = 9;
  const pick = async (col: number) => {
    if (!playing || busy) return;
    sfx.click();
    const r = await round.act('pick', { col });
    if (r?.active) {
      sfx.gem();
      const el = document.querySelector(`[data-tower="${(r.level ?? 1) - 1}-${col}"]`);
      if (el) fx.coinsFrom(el, 5, 0.5);
    }
  };
  const random = () => pick(Math.floor(Math.random() * cols));
  return (
    <GameShell
      id="tower"
      info={<p>Climb nine floors. Each floor hides bombs among its tiles — pick a safe one to move up and grow the multiplier. Cash out whenever you like; a bomb ends the climb.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={cfg ? `${cfg.cols - cfg.bombs}/${cfg.cols} safe` : ''}>Difficulty</Label>
            <Segmented size="sm" value={diff} onChange={setDiff} disabled={playing} options={(['easy', 'medium', 'hard', 'expert', 'master'] as Diff[]).map((d) => ({ value: d, label: d }))} />
          </div>
          {playing && state && (
            <div>
              <Stat label="Floor" value={`${state.level} / ${levels}`} />
              <Stat label="Current" value={`${state.multiplier.toFixed(2)}×`} tone="acid" />
              <Stat label="Next floor" value={state.next ? `${state.next.toFixed(2)}×` : '—'} />
            </div>
          )}
          {playing ? (
            <div className="grid grid-cols-[1fr_56px] gap-2">
              <Button size="xl" variant="paper" disabled={busy || !state?.level} onClick={() => round.act('cashout')} label={state?.level ? `Cash ${fmt((state.amount ?? 0) * state.multiplier)}` : 'Cash out'} />
              <button onClick={random} disabled={busy} className="grid h-16 place-items-center rounded-[3px] border border-paper/15 text-paper/70 hover:border-acid hover:text-acid"><Icon.shuffle size={20} /></button>
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); sfx.bet(); round.start({ amount, difficulty: diff }); }} loading={busy} label="Start climb" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[600px] items-center justify-center gap-6 p-4 md:p-8" style={{ perspective: 1400 }}>
        <div className="flex w-full max-w-[520px] flex-col-reverse gap-1.5" style={{ transform: 'rotateX(14deg)', transformStyle: 'preserve-3d' }}>
          {Array.from({ length: levels }).map((_, row) => {
            const active = playing && state?.level === row;
            const passed = !!state && row < state.level;
            const bombs = state?.bombs[row] ?? [];
            const picked = state?.picks[row];
            return (
              <div key={row} className={cn('flex items-center gap-2', !active && !passed && 'opacity-70')}>
                <span className={cn('num w-14 shrink-0 text-right text-[11px]', active ? 'text-acid' : passed ? 'text-paper/70' : 'text-paper/30')}>{cfg?.multipliers[row]?.toFixed(2)}×</span>
                <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
                  {Array.from({ length: cols }).map((_, col) => {
                    const isBomb = bombs.includes(col);
                    const isPick = picked === col;
                    const revealed = passed || (!!state && !state.active && row <= state.level);
                    return (
                      <motion.button
                        key={col}
                        data-tower={`${row}-${col}`}
                        disabled={!active || busy}
                        onClick={() => pick(col)}
                        whileHover={active ? { y: -4, scale: 1.03 } : undefined}
                        whileTap={active ? { scale: 0.95 } : undefined}
                        data-cursor={active ? 'PICK' : undefined}
                        className={cn(
                          'relative grid h-11 place-items-center rounded-[3px] border transition-colors md:h-12',
                          active ? 'border-acid/50 bg-acid/[.07] hover:bg-acid/20' : 'border-paper/10 bg-ink-2/80',
                          revealed && isPick && !isBomb && 'border-acid bg-acid text-ink-0',
                          revealed && isBomb && (isPick ? 'border-ember bg-ember text-ink-0' : 'border-ember/40 bg-ember/10 text-ember')
                        )}
                      >
                        {revealed && (isBomb ? <span className="display text-xl">✕</span> : isPick ? <span className="display text-xl">◆</span> : null)}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <ResultBand show={show && !!state && !state.active} tone={state?.lost ? 'lose' : 'win'} title={state?.lost ? 'Fell.' : `${state?.multiplier.toFixed(2)}×`} sub={state?.lost ? `floor ${state.level + 1} was rigged` : `+${fmt(state?.payout ?? 0)} coins`} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
