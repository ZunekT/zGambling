import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { ORIGINALS } from '@/lib/games';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { burst } from '@/lib/fx';
import { showBigWin } from '@/components/BigWin';
import { GEM_COLORS } from '@/components/three/gemColors';

const Gems3D = lazy(() => import('@/components/three/Gems3D'));
const meta = ORIGINALS.find((g) => g.id === 'diamonds')!;

const HANDS: { id: string; name: string; pattern: number[] }[] = [
  { id: 'five', name: 'Five of a kind', pattern: [0, 0, 0, 0, 0] },
  { id: 'four', name: 'Four of a kind', pattern: [0, 0, 0, 0, 1] },
  { id: 'fullHouse', name: 'Full house', pattern: [0, 0, 0, 1, 1] },
  { id: 'three', name: 'Three of a kind', pattern: [0, 0, 0, 1, 2] },
  { id: 'twoPair', name: 'Two pair', pattern: [0, 0, 1, 1, 2] },
  { id: 'pair', name: 'One pair', pattern: [0, 0, 1, 2, 3] },
  { id: 'none', name: 'Nothing', pattern: [0, 1, 2, 3, 4] },
];
const DOTS = ['#3dffa2', '#c084fc', '#fde047', '#ff3d6e', '#22d3ee'];

export default function Diamonds() {
  const [amount, setAmount] = useBetAmount('diamonds', 1);
  const [busy, setBusy] = useState(false);
  const [gems, setGems] = useState<(string | null)[]>([null, null, null, null, null]);
  const [revealId, setRevealId] = useState(0);
  const [hand, setHand] = useState<string | null>(null);
  const [pays, setPays] = useState<Record<string, number>>({});
  const [last, setLast] = useState<null | { payout: number; multiplier: number }>(null);
  const setBalance = useStore((s) => s.setBalance);

  useEffect(() => {
    api('/games/diamonds/table', { silent: true }).then((t) => setPays(t.pays)).catch(() => {});
  }, []);

  const counts: Record<string, number> = {};
  gems.forEach((g) => g && (counts[g] = (counts[g] || 0) + 1));
  const hot = gems.map((g) => !!g && hand !== null && counts[g] >= 2);

  const play = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setHand(null);
    setLast(null);
    sfx.bet();
    try {
      const r = await api('/games/diamonds', { body: { amount } });
      setGems(r.gems);
      setRevealId((n) => n + 1);
      for (let i = 0; i < 5; i++) setTimeout(sfx.gem, 250 + i * 120);
      setTimeout(() => {
        setHand(r.hand);
        setLast({ payout: r.payout, multiplier: r.multiplier });
        setBalance(r.balance);
        if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier);
        else if (r.multiplier >= 1) { sfx.win(); burst(0.6, 0.45, 0.7); }
        else sfx.lose();
        setBusy(false);
      }, 1100);
    } catch {
      setBusy(false);
    }
  };

  return (
    <GameShell
      id="diamonds"
      title="Diamonds"
      emoji={meta.emoji}
      from={meta.from}
      to={meta.to}
      info={<p>Five gems are drawn from seven colours. Your payout depends on the "hand" they form — from a single pair up to five of a kind for <b>{pays.five ?? 100}×</b>.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div className="space-y-1.5">
            {HANDS.map((h) => (
              <motion.div
                key={h.id}
                animate={hand === h.id ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                className={cn('flex items-center gap-3 rounded-xl px-3 py-2 ring-1 transition-colors', hand === h.id ? (h.id === 'none' ? 'bg-neon-red/15 ring-neon-red/40' : 'bg-win/15 ring-win/50 shadow-[0_0_24px_-8px_#3dffa2]') : 'bg-ink-950/50 ring-white/5')}
              >
                <div className="flex gap-1">
                  {h.pattern.map((p, i) => (
                    <span key={i} className="h-2.5 w-2.5 rotate-45 rounded-[2px]" style={{ background: DOTS[p], boxShadow: `0 0 6px ${DOTS[p]}` }} />
                  ))}
                </div>
                <span className="flex-1 text-xs font-semibold text-white/70">{h.name}</span>
                <span className="font-mono text-sm font-bold">{pays[h.id] ?? '—'}×</span>
              </motion.div>
            ))}
          </div>
          <Button size="xl" className="w-full" onClick={play} loading={busy}>
            Draw gems 💎
          </Button>
        </>
      }
    >
      <Suspense fallback={null}>
        <Gems3D gems={gems} revealId={revealId} hot={hot} />
      </Suspense>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center gap-[3.5%] px-[8%] pb-24">
        {gems.map((g, i) => (
          <div key={i} className="h-2 flex-1 rounded-full" style={{ background: g ? GEM_COLORS[g] : '#ffffff10', boxShadow: g && hot[i] ? `0 0 20px ${GEM_COLORS[g]}` : undefined, opacity: g ? 1 : 0.5 }} />
        ))}
      </div>
      <AnimatePresence>
        {last && hand && (
          <motion.div key={revealId} initial={{ opacity: 0, y: 20, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 bottom-6 text-center">
            <div className={cn('font-display text-3xl font-black', last.multiplier >= 1 ? 'text-win [text-shadow:0_0_30px_#3dffa2]' : last.multiplier > 0 ? 'text-neon-gold' : 'text-white/50')}>
              {HANDS.find((h) => h.id === hand)?.name} · {last.multiplier}×
            </div>
            {last.payout > 0 && <div className="font-mono text-sm text-white/70">+{fmt(last.payout)}</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
