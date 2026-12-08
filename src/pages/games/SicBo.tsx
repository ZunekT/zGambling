import { useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type R = { dice: number[]; sum: number; payout: number; amount: number; balance: number; lines: Record<string, number>; multiplier: number };
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]], 6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
};
// cube faces: front 1, back 6, right 2, left 5, top 3, bottom 4 → rotation that brings face v to the front
const FACE_ROT: Record<number, [number, number]> = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
const TOTALS: [number, string][] = [[4, '60:1'], [5, '30:1'], [6, '17:1'], [7, '12:1'], [8, '8:1'], [9, '6:1'], [10, '6:1'], [11, '6:1'], [12, '6:1'], [13, '8:1'], [14, '12:1'], [15, '17:1'], [16, '30:1'], [17, '60:1']];

function Face({ v, t }: { v: number; t: string }) {
  return (
    <div className="absolute inset-0 rounded-[14px] border border-black/20 bg-[radial-gradient(circle_at_35%_30%,#fff,#ece8df_60%,#cfc9bc)]" style={{ transform: t, backfaceVisibility: 'hidden' }}>
      {PIPS[v].map(([x, y], i) => (
        <span key={i} className="absolute h-[16%] w-[16%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${x}%`, top: `${y}%`, background: v === 1 ? '#ff4d2d' : '#121215' }} />
      ))}
    </div>
  );
}

function Die({ value, rollId, i }: { value: number; rollId: number; i: number }) {
  const [rx, ry] = FACE_ROT[value];
  const spins = rollId ? 2 + i : 0;
  const s = 84, h = s / 2;
  return (
    <div style={{ perspective: 600, width: s, height: s }}>
      <motion.div
        className="relative h-full w-full preserve-3d"
        animate={{ rotateX: rx + 360 * spins + (rollId % 2) * 0.001, rotateY: ry + 360 * spins, y: rollId ? [0, -90, 0, -20, 0] : 0 }}
        transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1], delay: i * 0.1, y: { duration: 1.2, delay: i * 0.1, times: [0, 0.35, 0.7, 0.85, 1] } }}
      >
        <Face v={1} t={`translateZ(${h}px)`} />
        <Face v={6} t={`rotateY(180deg) translateZ(${h}px)`} />
        <Face v={2} t={`rotateY(90deg) translateZ(${h}px)`} />
        <Face v={5} t={`rotateY(-90deg) translateZ(${h}px)`} />
        <Face v={3} t={`rotateX(90deg) translateZ(${h}px)`} />
        <Face v={4} t={`rotateX(-90deg) translateZ(${h}px)`} />
      </motion.div>
    </div>
  );
}

export default function SicBo() {
  const chips = useChipBets(1);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<R | null>(null);
  const [rollId, setRollId] = useState(0);
  const [show, setShow] = useState(false);
  const [history, setHistory] = useState<{ id: number; label: string; win: boolean }[]>([]);
  const setBalance = useStore((s) => s.setBalance);
  const roll = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setShow(false);
    sfx.bet();
    try {
      const res = await api<R>('/games/sicbo', { body: { bets: chips.bets } });
      setBalance(useStore.getState().user!.balance - res.amount);
      setR(res);
      setRollId((x) => x + 1);
      for (let i = 0; i < 8; i++) setTimeout(sfx.tick, i * 120);
      setTimeout(() => {
        setBalance(res.balance);
        setShow(true);
        setHistory((h) => [{ id: Date.now(), label: `${res.dice.join('·')} = ${res.sum}`, win: res.payout > res.amount }, ...h].slice(0, 10));
        if (res.multiplier >= 10) showBigWin(res.payout, res.multiplier, 'Sic Bo');
        else if (res.payout > res.amount) {
          sfx.win();
          fx.coins(innerWidth * 0.4, innerHeight * 0.4, 24, 1);
          useScene.getState().flash('#d4ff3a');
        } else sfx.lose();
        setBusy(false);
      }, 1700);
    } catch {
      setBusy(false);
    }
  };
  const win = (k: string) => !busy && !!r && (r.lines[k] ?? 0) > 0;
  const spot = (id: string, label: React.ReactNode, sub: string, cls = '') => (
    <BetSpot key={id} id={id} bets={chips.bets} place={chips.place} disabled={busy} win={win(id)} className={cn('border-paper/10', cls)}>
      <div className="p-2">
        <div className="display text-2xl leading-none">{label}</div>
        <div className="label mt-1 text-paper/40">{sub}</div>
      </div>
    </BetSpot>
  );
  return (
    <GameShell
      id="sicbo"
      info={<p>Three dice are rolled. Bet on Small (4–10) or Big (11–17), odd/even, an exact total, a specific double or triple, any triple, or single faces (paid per die). Triples lose small/big and odd/even bets.</p>}
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={busy} />
          <Button size="xl" className="w-full" onClick={roll} loading={busy} disabled={!chips.total} label="Roll" data-cursor="ROLL" />
        </>
      }
    >
      <div className="relative flex h-full min-h-[640px] flex-col">
        <div className="relative flex flex-1 items-center justify-center gap-6 py-8">
          {(r?.dice ?? [1, 2, 3]).map((v, i) => (
            <Die key={i} value={v} rollId={rollId} i={i} />
          ))}
          {r && !busy && (
            <div className="absolute right-4 top-4 text-right">
              <div className="label text-paper/40">Total</div>
              <div className="display text-7xl">{r.sum}</div>
            </div>
          )}
          <Tape className="absolute left-4 top-4 max-w-[45%] !justify-start" items={history} />
        </div>
        <div className="space-y-px border-t border-paper/10 p-2">
          <div className="grid grid-cols-4 gap-px">
            {spot('small', 'Small', '4–10 · 1:1')}
            {spot('odd', 'Odd', '1:1')}
            {spot('even', 'Even', '1:1')}
            {spot('big', 'Big', '11–17 · 1:1')}
          </div>
          <div className="grid grid-cols-7 gap-px">
            {TOTALS.map(([t, o]) => spot(`t${t}`, t, o))}
          </div>
          <div className="grid grid-cols-6 gap-px">
            {[1, 2, 3, 4, 5, 6].map((f) => spot(`double${f}`, `${f}·${f}`, 'double 10:1'))}
          </div>
          <div className="grid grid-cols-7 gap-px">
            {[1, 2, 3, 4, 5, 6].map((f) => spot(`triple${f}`, `${f}${f}${f}`, '180:1'))}
            {spot('anytriple', 'Any', 'triple 30:1')}
          </div>
          <div className="grid grid-cols-6 gap-px">
            {[1, 2, 3, 4, 5, 6].map((f) => spot(`one${f}`, f, '1–3:1 per die'))}
          </div>
        </div>
        <ResultBand
          show={show && !!r}
          tone={r && r.payout > r.amount ? 'win' : r && r.payout > 0 ? 'push' : 'lose'}
          title={r ? `${r.dice.join(' · ')}` : ''}
          sub={r ? `total ${r.sum} · paid ${fmt(r.payout)}` : ''}
          onClose={() => setShow(false)}
          className="top-[22%]"
        />
      </div>
    </GameShell>
  );
}
