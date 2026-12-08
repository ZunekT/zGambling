import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';
import { GemStage, GEM_HEX } from '@/three/stages/GemStage';

const HANDS: { id: string; name: string; pattern: number[] }[] = [
  { id: 'five', name: 'Five of a kind', pattern: [0, 0, 0, 0, 0] },
  { id: 'four', name: 'Four of a kind', pattern: [0, 0, 0, 0, 1] },
  { id: 'fullHouse', name: 'Full house', pattern: [0, 0, 0, 1, 1] },
  { id: 'three', name: 'Three of a kind', pattern: [0, 0, 0, 1, 2] },
  { id: 'twoPair', name: 'Two pair', pattern: [0, 0, 1, 1, 2] },
  { id: 'pair', name: 'One pair', pattern: [0, 0, 1, 2, 3] },
  { id: 'none', name: 'Nothing', pattern: [0, 1, 2, 3, 4] },
];
const DOTS = ['#c8ff2e', '#b99bff', '#ffe066', '#ff5a3a', '#7fd6ff'];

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
      for (let i = 0; i < 5; i++) setTimeout(sfx.gem, 260 + i * 115);
      setTimeout(() => {
        setHand(r.hand);
        setLast({ payout: r.payout, multiplier: r.multiplier });
        setBalance(r.balance);
        if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Diamonds');
        else if (r.multiplier >= 1) {
          sfx.win();
          fx.coins(innerWidth * 0.4, innerHeight * 0.45, 22, 0.9);
          useScene.getState().flash('#7fd6ff');
        } else sfx.lose();
        setBusy(false);
      }, 1150);
    } catch {
      setBusy(false);
    }
  };

  return (
    <GameShell
      id="diamonds"
      transparent
      info={<p>Five gems are drawn from seven colours. The hand they form decides the payout — from a single pair up to five of a kind at {pays.five ?? 100}×.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label index="02">Hands</Label>
            <div className="border-t border-paper/10">
              {HANDS.map((h) => {
                const on = hand === h.id;
                return (
                  <motion.div
                    key={h.id}
                    animate={on ? { x: [0, 6, 0] } : { x: 0 }}
                    className={cn('flex items-center gap-3 border-b border-paper/[.07] px-2 py-2 transition-colors', on && (h.id === 'none' ? 'bg-ember text-ink-0' : 'bg-acid text-ink-0'))}
                  >
                    <div className="flex gap-1">
                      {h.pattern.map((p, i) => (
                        <span key={i} className="h-2.5 w-2.5 rotate-45" style={{ background: on ? '#08080a' : DOTS[p] }} />
                      ))}
                    </div>
                    <span className={cn('flex-1 text-[13px]', on ? 'font-semibold' : 'text-paper/70')}>{h.name}</span>
                    <span className="num text-[13px] font-semibold">{pays[h.id] ?? '—'}×</span>
                  </motion.div>
                );
              })}
            </div>
          </div>
          <Button size="xl" className="w-full" onClick={play} loading={busy} label="Draw" data-cursor="DRAW" />
        </>
      }
    >
      <GemStage className="absolute inset-0" gems={gems} revealId={revealId} hot={hot} />
      <div className="pointer-events-none absolute inset-x-[7%] top-5 flex gap-[3%]">
        {gems.map((g, i) => (
          <div key={i} className="h-[3px] flex-1" style={{ background: g ? GEM_HEX[g] : 'rgba(236,232,223,.08)', boxShadow: g && hot[i] ? `0 0 16px ${GEM_HEX[g]}` : undefined }} />
        ))}
      </div>
      <AnimatePresence>
        {last && hand && (
          <motion.div key={revealId} className="pointer-events-none absolute inset-x-0 bottom-6 text-center" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className={cn('display text-[clamp(2.6rem,6vw,5rem)]', last.multiplier >= 1 ? 'text-acid' : last.multiplier > 0 ? 'text-gold' : 'text-paper/40')}>
              {HANDS.find((h) => h.id === hand)?.name}
            </div>
            <div className="num text-sm text-paper/70">{last.multiplier}× {last.payout > 0 && `· +${fmt(last.payout)}`}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
