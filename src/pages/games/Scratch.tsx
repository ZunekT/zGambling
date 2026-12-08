import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { ResultBand } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Prize = { m: number; w: number; sym: string | null };
type R = { grid: string[]; symbol: string | null; multiplier: number; payout: number; amount: number; balance: number };

export default function Scratch() {
  const [amount, setAmount] = useBetAmount('scratch', 1);
  const [table, setTable] = useState<Prize[]>([]);
  const [r, setR] = useState<R | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState<boolean[]>(Array(9).fill(false));
  const [done, setDone] = useState(false);
  const [show, setShow] = useState(false);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const setBalance = useStore((s) => s.setBalance);
  useEffect(() => {
    api('/games/scratch/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const label = (sym: string) => `${table.find((p) => p.sym === sym)?.m ?? '?'}×`;

  const paint = useCallback(() => {
    canvases.current.forEach((c) => {
      if (!c) return;
      const g = c.getContext('2d')!;
      c.width = c.offsetWidth * 2;
      c.height = c.offsetHeight * 2;
      g.globalCompositeOperation = 'source-over';
      const grad = g.createLinearGradient(0, 0, c.width, c.height);
      grad.addColorStop(0, '#8d8f96');
      grad.addColorStop(0.45, '#eeeef2');
      grad.addColorStop(0.55, '#c9cbd1');
      grad.addColorStop(1, '#6f727c');
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(8,8,10,.35)';
      g.font = `600 ${c.height * 0.14}px "Martian Mono Variable", monospace`;
      g.textAlign = 'center';
      g.fillText('SCRATCH', c.width / 2, c.height / 2 + c.height * 0.05);
    });
  }, []);

  const buy = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setShow(false);
    setDone(false);
    sfx.bet();
    try {
      const res = await api<R>('/games/scratch', { body: { amount } });
      setR(res);
      setRevealed(Array(9).fill(false));
      setBalance(res.balance - res.payout);
      requestAnimationFrame(paint);
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  };

  const finish = useCallback(() => {
    if (!r || done) return;
    setDone(true);
    setRevealed(Array(9).fill(true));
    setBalance(r.balance);
    setShow(true);
    if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Scratch');
    else if (r.multiplier >= 1) {
      sfx.win();
      fx.coins(innerWidth * 0.4, innerHeight * 0.5, 26, 1);
      useScene.getState().flash('#d4ff3a');
    } else sfx.lose();
  }, [r, done, setBalance]);

  const scratch = (i: number, e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!r || revealed[i] || e.buttons === 0 && e.pointerType === 'mouse') return;
    const c = e.currentTarget;
    const rect = c.getBoundingClientRect();
    const g = c.getContext('2d')!;
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.arc(((e.clientX - rect.left) / rect.width) * c.width, ((e.clientY - rect.top) / rect.height) * c.height, c.width * 0.13, 0, Math.PI * 2);
    g.fill();
    if (Math.random() < 0.3) sfx.tick();
    if (Math.random() < 0.15) {
      const data = g.getImageData(0, 0, c.width, c.height).data;
      let clear = 0;
      for (let k = 3; k < data.length; k += 64) if (data[k] === 0) clear++;
      if (clear / (data.length / 64) > 0.5) {
        setRevealed((rv) => {
          const n = rv.slice();
          n[i] = true;
          if (n.every(Boolean)) setTimeout(finish, 200);
          return n;
        });
      }
    }
  };

  const tw = table.reduce((s, p) => s + p.w, 0);
  return (
    <GameShell
      id="scratch"
      info={<p>Buy a ticket for your stake and scratch the nine silver panels with your cursor (or finger). Three matching values pay that multiplier. Reveal all at once if you're impatient.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy || (!!r && !done)} />
          <div>
            <Label index="02">Prizes</Label>
            <div className="grid grid-cols-2 gap-px bg-paper/10">
              {table.filter((p) => p.sym).map((p) => (
                <div key={p.sym} className="flex items-center justify-between bg-ink-1 px-3 py-1.5">
                  <span className="display text-2xl">{p.m}×</span>
                  <span className="label text-paper/40">{((p.w / tw) * 100).toFixed(p.w / tw < 0.01 ? 2 : 1)}%</span>
                </div>
              ))}
            </div>
          </div>
          {r && !done ? (
            <Button size="xl" variant="paper" className="w-full" onClick={finish} label="Reveal all" />
          ) : (
            <Button size="xl" className="w-full" onClick={buy} loading={busy} label="Buy ticket" data-cursor="BUY" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] items-center justify-center p-4 md:p-10">
        <motion.div key={r ? String(r.grid) + amount : 'empty'} initial={{ rotateX: 50, opacity: 0, y: 40 }} animate={{ rotateX: 0, opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }} style={{ transformPerspective: 1000 }} className="w-full max-w-[560px] rounded-[6px] bg-acid p-4 text-ink-0 shadow-[0_40px_80px_-20px_rgba(0,0,0,.8)] md:p-6">
          <div className="flex items-end justify-between">
            <div className="display text-6xl leading-none">Scratch</div>
            <div className="label text-right opacity-70">match three<br />win up to {table.at(-1)?.m ?? 500}×</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {Array.from({ length: 9 }).map((_, i) => {
              const sym = r?.grid[i];
              const match = done && r?.symbol && sym === r.symbol;
              return (
                <div key={i} className={cn('relative aspect-[4/3] overflow-hidden rounded-[3px] bg-ink-0', match && 'ring-4 ring-ink-0')}>
                  <div className={cn('absolute inset-0 grid place-items-center', match ? 'bg-ink-0 text-acid' : 'text-paper')}>
                    <span className="display text-4xl md:text-5xl">{sym ? label(sym) : ''}</span>
                  </div>
                  {r && !revealed[i] && (
                    <canvas
                      ref={(el) => { canvases.current[i] = el; }}
                      className="absolute inset-0 h-full w-full touch-none"
                      data-cursor="SCRATCH"
                      onPointerMove={(e) => scratch(i, e)}
                      onPointerDown={(e) => scratch(i, e)}
                    />
                  )}
                  {!r && <div className="absolute inset-0 bg-[linear-gradient(135deg,#8d8f96,#eeeef2_45%,#c9cbd1_55%,#6f727c)]" />}
                </div>
              );
            })}
          </div>
          <div className="label mt-3 flex justify-between opacity-60"><span>No. {r ? String(r.amount * 7919).slice(-6) : '000000'}</span><span>Play money · zGambling</span></div>
        </motion.div>
        <ResultBand show={show && !!r} tone={r && r.multiplier >= 1 ? 'win' : r && r.multiplier > 0 ? 'push' : 'lose'} title={r?.multiplier ? `${r.multiplier}×` : 'No match'} sub={r?.multiplier ? `+${fmt(r.payout)} coins` : 'better luck next ticket'} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
