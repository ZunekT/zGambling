import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { api } from '@/lib/api';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type Mode = 'quick' | 'classic' | 'hard';
type R = Settled & { mode: Mode; card: number[][]; drawn: number[]; lines: number[] };
type Table = { modes: Record<Mode, { balls: number; pays: number[]; rtp: number }>; lines: [number, number][][] };
const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const COLORS = ['#ff4d2d', '#e6c27a', '#d4ff3a', '#7fd6ff', '#b9d6ff'];

export default function Bingo() {
  const [amount, setAmount] = useBetAmount('bingo', 1);
  const [mode, setMode] = useState<Mode>('classic');
  const [ui, setUi] = useState<'manual' | 'auto'>('manual');
  const [table, setTable] = useState<Table | null>(null);
  const [count, setCount] = useState(0);
  const [show, setShow] = useState(false);
  const fast = useRef(false);
  const g = useInstant<R>('bingo', 'Bingo', '#7fd6ff');
  useEffect(() => {
    api<Table>('/games/bingo/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const r = g.last;
  const play = (stakeMul = 1) =>
    g.play({ amount: Math.round(amount * stakeMul * 100) / 100, mode }, async (res) => {
      setShow(false);
      setCount(0);
      fast.current = ui === 'auto';
      await sleep(150);
      for (let i = 1; i <= res.drawn.length; i++) {
        setCount(i);
        if (new Set(res.card.flat()).has(res.drawn[i - 1])) sfx.tick();
        if (!fast.current) await sleep(55);
      }
      setCount(res.drawn.length);
      await sleep(fast.current ? 120 : 350);
      setShow(true);
    });
  const auto = useAutoBet(play);
  const drawnSet = new Set(r?.drawn.slice(0, count) ?? []);
  const lineCells = new Set((show && r && table ? r.lines.flatMap((i) => table.lines[i].map(([c, rr]) => `${c}:${rr}`)) : []) as string[]);
  const pays = table?.modes[mode].pays ?? [];
  const lastBall = r && count ? r.drawn[count - 1] : null;
  return (
    <GameShell
      id="bingo"
      info={<p>You get a fresh 75-ball card every round (the centre is free). The draw is quick (50 balls), classic (40) or hard (30). When the draw ends you are paid by how many lines you completed — rows, columns and both diagonals count. Fewer balls make lines rarer but the table pays far more.</p>}
      controls={
        <>
          <Segmented value={ui} onChange={setUi} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={g.busy || auto.running} />
          <div>
            <Label index="02" right={`${table?.modes[mode].balls ?? '—'} balls`}>Draw</Label>
            <Segmented value={mode} onChange={setMode} disabled={g.busy || auto.running} options={[{ value: 'quick', label: 'Quick' }, { value: 'classic', label: 'Classic' }, { value: 'hard', label: 'Hard' }]} />
          </div>
          <div>
            <Label index="03">Lines pay</Label>
            <div className="grid grid-cols-4 gap-px bg-paper/10">
              {pays.slice(1).map((m, i) => (
                <div key={i} className={cn('bg-ink-1 px-2 py-1.5 text-center', show && r && Math.min(r.lines.length, pays.length - 1) === i + 1 && 'bg-acid text-ink-0')}>
                  <div className="label text-[9px] opacity-60">{i + 1}{i + 2 === pays.length ? '+' : ''} line{i ? 's' : ''}</div>
                  <div className="num text-[12px] font-semibold">{m}×</div>
                </div>
              ))}
            </div>
          </div>
          {ui === 'auto' ? <AutoPanel auto={auto} disabled={g.busy} /> : <Button size="xl" className="w-full" onClick={() => play()} loading={g.busy} label="Buy card" data-cursor="PLAY" />}
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[620px] flex-col items-center justify-center gap-6 p-4 lg:flex-row lg:items-center lg:gap-10">
        <div className="relative">
          <div className="grid grid-cols-5 gap-1.5">
            {LETTERS.map((l, c) => (
              <div key={l} className="display grid h-12 place-items-center text-4xl" style={{ color: COLORS[c] }}>{l}</div>
            ))}
            {Array.from({ length: 25 }).map((_, k) => {
              const rr = Math.floor(k / 5), c = k % 5;
              const n = r?.card[c][rr] ?? null;
              const free = rr === 2 && c === 2;
              const hit = free || (n !== null && drawnSet.has(n));
              const inLine = lineCells.has(`${c}:${rr}`);
              return (
                <div key={k} className={cn('relative grid h-14 w-14 place-items-center rounded-[3px] border sm:h-16 sm:w-16', inLine ? 'border-acid' : 'border-paper/12', 'bg-ink-2/80')}>
                  <span className={cn('num text-lg font-semibold', hit && !free ? 'text-ink-0' : 'text-paper/80')}>{free ? '' : n ?? ''}</span>
                  <AnimatePresence>
                    {hit && (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute inset-1.5 -z-0 rounded-full" style={{ background: free ? 'rgba(212,255,58,.25)' : inLine ? '#d4ff3a' : COLORS[c] }}>
                        {free && <span className="label grid h-full place-items-center text-[10px] text-acid">Free</span>}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {hit && !free && <span className="num absolute text-lg font-semibold text-ink-0">{n}</span>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex w-full max-w-[300px] flex-col items-center gap-4">
          <AnimatePresence mode="wait">
            <motion.div key={lastBall ?? 'none'} initial={{ y: -60, scale: 0.6, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} className="grid h-28 w-28 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#ece8df_55%,#9a978f)] shadow-[0_20px_40px_-12px_rgba(0,0,0,.8)]">
              <div className="text-center leading-none text-ink-0">
                <div className="label text-[11px]" style={{ color: lastBall ? COLORS[Math.floor((lastBall - 1) / 15)] : undefined }}>{lastBall ? LETTERS[Math.floor((lastBall - 1) / 15)] : '—'}</div>
                <div className="display text-5xl">{lastBall ?? '?'}</div>
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="label text-paper/45">{r ? `${count} / ${r.drawn.length} balls` : 'Buy a card to start the draw'}</div>
          <div className="flex flex-wrap justify-center gap-1">
            {(r?.drawn.slice(0, count) ?? []).slice(-24).map((b) => (
              <span key={b} className={cn('num grid h-7 w-7 place-items-center rounded-full text-[10px] font-semibold', r?.card.flat().includes(b) ? 'bg-paper text-ink-0' : 'bg-paper/10 text-paper/50')}>{b}</span>
            ))}
          </div>
        </div>
        <ResultBand show={show && !!r && ui === 'manual'} tone={r && r.multiplier >= 1 ? 'win' : r && r.multiplier > 0 ? 'push' : 'lose'} title={r ? (r.lines.length ? `${r.lines.length} line${r.lines.length > 1 ? 's' : ''}` : 'No line') : ''} sub={r ? `${r.multiplier}× · ${fmt(r.payout)}` : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
