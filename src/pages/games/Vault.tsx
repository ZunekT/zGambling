import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { celebrate } from '@/components/games/kit';
import { api } from '@/lib/api';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type Diff = 'easy' | 'medium' | 'hard' | 'expert' | 'insane';
type R = { active: boolean; amount: number; difficulty: Diff; dials: number; alarmsPerDial: number; level: number; picks: number[]; multiplier: number; next: number | null; alarms: number[][]; sealed: boolean; cracked: boolean; payout?: number; balance?: number };
type Table = Record<Diff, { alarms: number; multipliers: number[] }>;

export default function Vault() {
  const [amount, setAmount] = useBetAmount('vault', 1);
  const [diff, setDiff] = useState<Diff>('medium');
  const [table, setTable] = useState<Table | null>(null);
  const [show, setShow] = useState(false);
  const round = useRound<R>('vault', (r) => {
    setShow(true);
    if (r.sealed) {
      sfx.explode();
    } else celebrate(r.multiplier ?? 0, r.payout ?? 0, 'Vault', '#e6c27a');
  });
  const { state, playing, busy } = round;
  useEffect(() => {
    api<Table>('/games/vault/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const d = state?.difficulty ?? diff;
  const mults = table?.[d].multipliers ?? [];
  const pick = async (digit: number) => {
    if (!playing || busy) return;
    sfx.tick();
    const r = await round.act('pick', { digit });
    if (r?.active) sfx.gem();
  };
  const open = !!state && !state.active && !state.sealed;
  return (
    <GameShell
      id="vault"
      info={<p>Six dials stand between you and the vault. On every dial some digits trip the alarm — how many depends on the difficulty. Pick a safe digit to move to the next dial and grow the multiplier; trip an alarm and the vault seals with your stake inside. Cash out at any point after the first dial.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={`${table?.[diff].alarms ?? '—'} alarms / dial`}>Difficulty</Label>
            <Segmented size="sm" value={diff} onChange={setDiff} disabled={playing} options={(['easy', 'medium', 'hard', 'expert', 'insane'] as Diff[]).map((x) => ({ value: x, label: x }))} />
          </div>
          <div>
            <Stat label="Dials cracked" value={`${state?.level ?? 0} / 6`} />
            <Stat label="Current" value={`${(state?.multiplier ?? 1).toFixed(2)}×`} tone="acid" />
            <Stat label="Next dial" value={state?.next ? `${state.next.toFixed(2)}×` : '—'} />
          </div>
          {playing ? (
            <Button size="xl" variant="paper" className="w-full" onClick={() => round.act('cashout')} disabled={busy || !state?.level} label={state?.level ? `Cash ${fmt((state.amount ?? 0) * state.multiplier)}` : 'Crack a dial first'} />
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); sfx.bet(); round.start({ amount, difficulty: diff }); }} loading={busy} label="Approach the vault" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[620px] flex-col items-center justify-center gap-8 p-6 lg:flex-row lg:gap-12">
        <div className="relative" style={{ perspective: 1200 }}>
          <motion.div animate={{ rotateY: open ? -62 : 0 }} transition={{ duration: 1.4, ease: [0.76, 0, 0.24, 1] }} style={{ transformOrigin: '0% 50%' }} className="relative grid h-[340px] w-[340px] place-items-center rounded-full border-[10px] border-ink-4 bg-[radial-gradient(circle_at_40%_35%,#2a2a31,#121215_70%)] shadow-[0_40px_80px_-20px_rgba(0,0,0,.9),inset_0_0_40px_rgba(0,0,0,.8)] sm:h-[400px] sm:w-[400px]">
            {Array.from({ length: 10 }).map((_, i) => {
              const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
              const rr = 150;
              const alarmed = state?.alarms[state.level]?.includes(i) && !state.active;
              const picked = !state?.active && state?.picks[state.picks.length - 1] === i;
              return (
                <button
                  key={i}
                  disabled={!playing || busy}
                  onClick={() => pick(i)}
                  data-cursor={playing ? 'PICK' : undefined}
                  className={cn('absolute grid h-14 w-14 place-items-center rounded-full border-2 transition-colors sm:h-16 sm:w-16', playing ? 'border-paper/30 hover:border-acid hover:bg-acid hover:text-ink-0' : 'border-paper/10 text-paper/40', alarmed && 'border-ember bg-ember text-ink-0', picked && state?.sealed && 'ring-4 ring-ember')}
                  style={{ left: `calc(50% + ${Math.cos(a) * rr * 0.86}px - 28px)`, top: `calc(50% + ${Math.sin(a) * rr * 0.86}px - 28px)` }}
                >
                  <span className="num text-2xl font-bold">{i}</span>
                </button>
              );
            })}
            <div className="grid h-36 w-36 place-items-center rounded-full border-4 border-ink-5 bg-ink-2 shadow-[inset_0_0_30px_rgba(0,0,0,.8)]">
              <div className="text-center">
                <div className="label text-paper/40">Dial</div>
                <div className="display text-6xl">{Math.min(6, (state?.level ?? 0) + (state?.active ? 1 : 0)) || '—'}</div>
              </div>
            </div>
          </motion.div>
          <AnimatePresence>
            {open && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-[18%] -z-10 grid place-items-center rounded-full bg-[radial-gradient(circle,#e6c27a,#8a6a2a)]">
                <span className="display text-5xl text-ink-0">{(state?.multiplier ?? 0).toFixed(2)}×</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="flex w-full max-w-[260px] flex-col gap-1.5">
          {mults.map((m, i) => {
            const k = i + 1;
            const passed = (state?.level ?? 0) >= k;
            const current = state?.active && state.level + 1 === k;
            return (
              <div key={k} className={cn('flex items-center justify-between rounded-[3px] border px-3 py-2', passed ? 'border-acid bg-acid text-ink-0' : current ? 'border-paper/50' : 'border-paper/10 text-paper/45')}>
                <span className="label">Dial {k}</span>
                <span className="num font-semibold">{m.toFixed(2)}×</span>
                <span className="num text-[11px] opacity-60">{state?.picks[i] ?? ''}</span>
              </div>
            );
          })}
        </div>
        <ResultBand show={show && !!state && !state.active} tone={state?.sealed ? 'lose' : 'win'} title={state?.sealed ? 'Alarm tripped' : state?.cracked ? 'Vault cracked' : `${state?.multiplier.toFixed(2)}×`} sub={state?.sealed ? `digit ${state.picks[state.picks.length - 1]} was wired` : `+${fmt(state?.payout ?? 0)} coins`} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
