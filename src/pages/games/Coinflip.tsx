import { lazy, Suspense, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell, ProfileRow } from '@/components/GameShell';
import { BetInput, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { ORIGINALS } from '@/lib/games';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { burst } from '@/lib/fx';

const Coin3D = lazy(() => import('@/components/three/Coin3D'));
const meta = ORIGINALS.find((g) => g.id === 'coinflip')!;
type Side = 'heads' | 'tails';

export default function Coinflip() {
  const [amount, setAmount] = useBetAmount('coinflip', 1);
  const [side, setSide] = useState<Side>('heads');
  const [busy, setBusy] = useState(false);
  const [flipId, setFlipId] = useState(0);
  const [result, setResult] = useState<Side>('heads');
  const [outcome, setOutcome] = useState<null | { win: boolean; payout: number }>(null);
  const [history, setHistory] = useState<Side[]>([]);
  const [streak, setStreak] = useState(0);
  const pending = useRef<any>(null);
  const setBalance = useStore((s) => s.setBalance);

  const flip = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setOutcome(null);
    sfx.bet();
    try {
      const r = await api('/games/coinflip', { body: { amount, side } });
      setBalance(useStore.getState().user!.balance - amount);
      pending.current = r;
      setResult(r.result);
      setFlipId((n) => n + 1);
      sfx.whoosh();
    } catch {
      setBusy(false);
    }
  };

  const onDone = () => {
    const r = pending.current;
    if (!r) return;
    pending.current = null;
    setBalance(r.balance);
    setHistory((h) => [r.result, ...h].slice(0, 16));
    setOutcome({ win: r.win, payout: r.payout });
    setStreak((s) => (r.win ? s + 1 : 0));
    if (r.win) {
      sfx.win();
      burst(0.6, 0.45, 1);
    } else sfx.lose();
    setBusy(false);
  };

  const SideBtn = ({ s }: { s: Side }) => (
    <motion.button
      whileHover={{ rotateY: 20, scale: 1.04 }}
      whileTap={{ scale: 0.95 }}
      disabled={busy}
      onClick={() => { sfx.click(); setSide(s); }}
      style={{ transformPerspective: 500 }}
      className={cn(
        'flex flex-1 flex-col items-center gap-2 rounded-2xl p-3 ring-1 transition',
        side === s ? 'bg-white/10 ring-neon-gold/60 shadow-[0_0_30px_-8px_#ffd34d]' : 'bg-white/[.03] ring-white/10 opacity-70'
      )}
    >
      <span
        className={cn('grid h-14 w-14 place-items-center rounded-full font-display text-xl font-black shadow-[inset_0_-4px_0_#0004,0_8px_20px_#0006]', s === 'heads' ? 'bg-[radial-gradient(circle_at_30%_30%,#fff6c9,#ffd34d_45%,#b45309)] text-amber-900' : 'bg-[radial-gradient(circle_at_30%_30%,#e0f2fe,#a5b4fc_45%,#4338ca)] text-indigo-950')}
      >
        {s === 'heads' ? 'Z' : '★'}
      </span>
      <span className="text-sm font-bold capitalize">{s}</span>
    </motion.button>
  );

  return (
    <GameShell
      id="coinflip"
      title="Coinflip"
      emoji={meta.emoji}
      from={meta.from}
      to={meta.to}
      info={<p>Pick heads (Z) or tails (★). If the coin lands on your side you win <b>1.98×</b> your bet. 50% chance, 1% house edge.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div className="flex gap-3">
            <SideBtn s="heads" />
            <SideBtn s="tails" />
          </div>
          <ProfileRow label="Payout" value="1.98×" />
          <ProfileRow label="Profit on win" value={fmt(amount * 0.98)} />
          <Button size="xl" variant="gold" className="w-full" onClick={flip} loading={busy}>
            Flip coin
          </Button>
        </>
      }
    >
      <div className="absolute inset-0">
        <Suspense fallback={null}>
          <Coin3D flipId={flipId} result={result} onDone={onDone} />
        </Suspense>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center">
        {streak > 1 && (
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="rounded-full bg-neon-gold/15 px-4 py-1.5 font-display text-sm font-black text-neon-gold ring-1 ring-neon-gold/40">
            🔥 {streak} win streak
          </motion.div>
        )}
      </div>
      <AnimatePresence>
        {outcome && (
          <motion.div
            key={flipId}
            initial={{ opacity: 0, y: 30, scale: 0.6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 bottom-24 text-center"
          >
            <div className={cn('font-display text-5xl font-black italic', outcome.win ? 'text-win [text-shadow:0_0_30px_#3dffa2]' : 'text-neon-red [text-shadow:0_0_30px_#ff3d6e]')}>
              {outcome.win ? `+${fmt(outcome.payout)}` : 'MISS'}
            </div>
            <div className="mt-1 text-sm font-semibold uppercase tracking-widest text-white/50">{result}</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-x-0 bottom-0 flex gap-1.5 overflow-hidden p-4">
        <AnimatePresence initial={false}>
          {history.map((h, i) => (
            <motion.span
              layout
              key={history.length - i}
              initial={{ scale: 0, rotateY: 180 }}
              animate={{ scale: 1, rotateY: 0 }}
              className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black', h === 'heads' ? 'bg-neon-gold text-amber-900' : 'bg-indigo-400 text-indigo-950')}
            >
              {h === 'heads' ? 'Z' : '★'}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}
