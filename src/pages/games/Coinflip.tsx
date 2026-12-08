import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { CoinStage } from '@/three/stages/CoinStage';

type Side = 'heads' | 'tails';

function Face({ side, size = 44 }: { side: Side; size?: number }) {
  return (
    <span
      className={cn('grid place-items-center rounded-full font-black', side === 'heads' ? 'text-[#4a300c]' : 'text-[#26272c]')}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: side === 'heads' ? 'radial-gradient(circle at 35% 30%, #fff1cf, #e6c27a 45%, #8f6a2c)' : 'radial-gradient(circle at 35% 30%, #ffffff, #c9cbd1 45%, #6f727c)',
        boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.25), 0 6px 14px rgba(0,0,0,.5)',
      }}
    >
      {side === 'heads' ? 'Z' : '✦'}
    </span>
  );
}

export default function Coinflip() {
  const [amount, setAmount] = useBetAmount('coinflip', 1);
  const [side, setSide] = useState<Side>('heads');
  const [busy, setBusy] = useState(false);
  const [flipId, setFlipId] = useState(0);
  const [result, setResult] = useState<Side>('heads');
  const [outcome, setOutcome] = useState<null | { win: boolean; payout: number; side: Side }>(null);
  const [history, setHistory] = useState<{ s: Side; win: boolean; id: number }[]>([]);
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
    setHistory((h) => [{ s: r.result as Side, win: r.win, id: r.betId }, ...h].slice(0, 20));
    setOutcome({ win: r.win, payout: r.payout, side: r.result });
    setStreak((s) => (r.win ? s + 1 : 0));
    if (r.win) {
      sfx.win();
      fx.coins(innerWidth * 0.4, innerHeight * 0.5, 26, 1);
      useScene.getState().flash('#e6c27a');
    } else sfx.lose();
    setBusy(false);
  };

  return (
    <GameShell
      id="coinflip"
      transparent
      info={<p>Call heads (Z) or tails (✦). Land on your side and you're paid 1.98× your stake. Fifty-fifty, one percent edge — the purest bet in the house.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label index="02">Call it</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['heads', 'tails'] as Side[]).map((s) => (
                <button
                  key={s}
                  disabled={busy}
                  onClick={() => { sfx.click(); setSide(s); }}
                  className={cn('group flex items-center gap-3 rounded-[3px] border p-3 transition', side === s ? 'border-acid bg-acid/[.06]' : 'border-paper/10 hover:border-paper/30')}
                >
                  <motion.span animate={{ rotateY: side === s ? 360 : 0 }} transition={{ duration: 0.6 }}><Face side={s} size={38} /></motion.span>
                  <span className="text-left">
                    <span className="display block text-3xl">{s}</span>
                    <span className="label text-paper/40">1.98×</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <Stat label="Payout" value="1.98×" />
            <Stat label="Win chance" value="50.00%" />
            <Stat label="Profit on win" value={`+${fmt(amount * 0.98)}`} tone="acid" />
          </div>
          <Button size="xl" className="w-full" onClick={flip} loading={busy} data-cursor="FLIP" label="Flip" />
        </>
      }
    >
      <CoinStage className="absolute inset-0" flipId={flipId} result={result} onDone={onDone} />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
        <div className="label text-paper/40">Calling <span className="text-paper">{side}</span></div>
        <AnimatePresence>
          {streak > 1 && (
            <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="label bg-acid px-2 py-1 font-bold text-ink-0">
              Streak ×{streak}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {outcome && (
          <motion.div key={flipId} className="pointer-events-none absolute inset-x-0 bottom-20 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              initial={{ y: '60%', scaleY: 1.6 }}
              animate={{ y: 0, scaleY: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 14 }}
              className={cn('display text-[clamp(4rem,9vw,8rem)]', outcome.win ? 'text-acid' : 'text-ember')}
            >
              {outcome.side}
            </motion.div>
            <div className="num text-lg">{outcome.win ? `+${fmt(outcome.payout)}` : 'missed'}</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-x-0 bottom-0 flex gap-1.5 overflow-hidden border-t border-paper/10 bg-ink-0/60 p-3">
        <span className="label mr-2 self-center text-paper/35">Tape</span>
        <AnimatePresence initial={false}>
          {history.map((h) => (
            <motion.span key={h.id} layout initial={{ scale: 0, rotateY: 180 }} animate={{ scale: 1, rotateY: 0 }} className={cn('rounded-full', !h.win && 'opacity-40')}>
              <Face side={h.s} size={26} />
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}
