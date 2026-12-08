import { useRef, useState } from 'react';
import { animate, AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { ORIGINALS } from '@/lib/games';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { burst } from '@/lib/fx';
import { showBigWin } from '@/components/BigWin';
import Galaxy from '@/components/reactbits/Galaxy/Galaxy';

const meta = ORIGINALS.find((g) => g.id === 'limbo')!;

export default function Limbo() {
  const [amount, setAmount] = useBetAmount('limbo', 1);
  const [target, setTarget] = useState(2);
  const [text, setText] = useState('2.00');
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<null | { result: number; win: boolean; id: number }>(null);
  const [history, setHistory] = useState<{ result: number; win: boolean; id: number }[]>([]);
  const numRef = useRef<HTMLSpanElement>(null);
  const setBalance = useStore((s) => s.setBalance);
  const chance = 99 / target;

  const play = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    sfx.bet();
    setState(null);
    try {
      const r = await api('/games/limbo', { body: { amount, target } });
      const entry = { result: r.result, win: r.win, id: r.betId };
      const dur = Math.min(1.6, 0.5 + Math.log10(r.result + 1) * 0.6);
      sfx.whoosh();
      setState({ ...entry, win: false, result: 1 });
      let last = 0;
      await animate(1, r.result, {
        duration: dur,
        ease: [0.1, 0.6, 0.3, 1],
        onUpdate: (v) => {
          if (numRef.current) numRef.current.textContent = `${v.toFixed(2)}×`;
          if (performance.now() - last > 70) { sfx.tick(); last = performance.now(); }
        },
      });
      setState(entry);
      setHistory((h) => [entry, ...h].slice(0, 12));
      setBalance(r.balance);
      if (r.win) {
        sfx.win();
        if (target >= 10) showBigWin(r.payout, target);
        else burst(0.6, 0.45, 0.8);
      } else sfx.lose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  };

  const commit = (v: string) => {
    const n = Math.min(1000000, Math.max(1.01, Number(v) || 2));
    setTarget(Math.round(n * 100) / 100);
    setText(n.toFixed(2));
  };

  return (
    <GameShell
      id="limbo"
      title="Limbo"
      emoji={meta.emoji}
      from={meta.from}
      to={meta.to}
      info={<p>Set a target multiplier. A random multiplier is generated — if it is equal to or higher than your target, you win <b>bet × target</b>. Win chance = 99% / target.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label right={`${chance.toFixed(4)}% chance`}>Target multiplier</Label>
            <div className="flex items-center gap-2 rounded-xl bg-ink-950/70 p-1.5 ring-1 ring-white/10 focus-within:ring-neon-violet/60">
              <input value={text} disabled={busy} onChange={(e) => setText(e.target.value)} onBlur={() => commit(text)} className="w-full bg-transparent pl-2 font-mono text-lg font-bold outline-none" />
              <span className="pr-2 font-bold text-white/40">×</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {[1.5, 2, 5, 10, 100].map((v) => (
                <button key={v} disabled={busy} onClick={() => commit(String(v))} className={cn('h-8 rounded-lg bg-white/5 text-xs font-bold text-white/70 ring-1 ring-white/10 hover:bg-white/10', target === v && 'bg-neon-pink/25 text-white ring-neon-pink/50')}>
                  {v}×
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-ink-950/60 p-3 text-center ring-1 ring-white/5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/40">Profit on win</div>
            <div className="font-mono font-bold text-win">+{fmt(amount * (target - 1))}</div>
          </div>
          <Button size="xl" className="w-full" onClick={play} loading={busy}>
            Launch 🚀
          </Button>
        </>
      }
    >
      <div className="absolute inset-0 opacity-80">
        <Galaxy density={1.2} glowIntensity={0.35} saturation={0.6} hueShift={300} starSpeed={busy ? 3 : 0.5} speed={busy ? 2 : 0.6} mouseInteraction={false} transparent dpr={1} />
      </div>
      <div className="relative flex h-full min-h-[460px] flex-col items-center justify-center p-6">
        <div className="absolute right-4 top-4 flex gap-1.5">
          <AnimatePresence initial={false}>
            {history.map((h) => (
              <motion.span layout key={h.id} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className={cn('rounded-lg px-2 py-1 font-mono text-xs font-bold', h.win ? 'bg-win/15 text-win' : 'bg-white/5 text-white/50')}>
                {h.result.toFixed(2)}×
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        <motion.div
          animate={busy ? { y: [-4, 4, -4], rotate: [-3, 3, -3] } : state?.win ? { y: -60, scale: 1.3, rotate: -20 } : { y: 0, rotate: 0 }}
          transition={busy ? { duration: 0.15, repeat: Infinity } : { type: 'spring', stiffness: 120, damping: 10 }}
          className="mb-4 text-7xl drop-shadow-[0_0_30px_#ff2bd6]"
        >
          🚀
        </motion.div>
        <span
          ref={numRef}
          className={cn(
            'font-display text-7xl font-black tabular transition-colors md:text-9xl',
            !state ? 'text-white/20' : busy ? 'text-white' : state.win ? 'text-win [text-shadow:0_0_60px_#3dffa2]' : 'text-neon-red [text-shadow:0_0_60px_#ff3d6e]'
          )}
        >
          {state ? `${state.result.toFixed(2)}×` : '1.00×'}
        </span>
        <div className="mt-4 rounded-full bg-black/40 px-4 py-1.5 font-mono text-sm text-white/60 ring-1 ring-white/10">Target {target.toFixed(2)}×</div>
      </div>
    </GameShell>
  );
}
