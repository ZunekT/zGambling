import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { ResultBand } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';

type R = { ball: number; pick: number; cups: number; win: boolean; multiplier: number; payout: number; amount: number; balance: number };
type Phase = 'idle' | 'show' | 'shuffle' | 'pick' | 'reveal';

function CupArt({ lifted, chosen, win }: { lifted: boolean; chosen?: boolean; win?: boolean }) {
  return (
    <motion.svg viewBox="0 0 120 130" className="w-full" animate={{ y: lifted ? -70 : 0, rotate: lifted ? -8 : 0 }} transition={{ type: 'spring', stiffness: 220, damping: 18 }}>
      <defs>
        <linearGradient id="cup-g" x1="0" x2="1">
          <stop offset="0" stopColor="#3a3a44" />
          <stop offset=".35" stopColor="#b9d6ff" />
          <stop offset=".55" stopColor="#ece8df" />
          <stop offset="1" stopColor="#2a2a31" />
        </linearGradient>
      </defs>
      <path d="M30 8h60l18 112H12z" fill="url(#cup-g)" stroke={chosen ? (win ? '#d4ff3a' : '#ff4d2d') : 'rgba(0,0,0,.4)'} strokeWidth={chosen ? 4 : 1} />
      <rect x="8" y="114" width="104" height="10" rx="3" fill="#cfd0d6" />
      <path d="M38 20h44" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
    </motion.svg>
  );
}

export default function Cups() {
  const [amount, setAmount] = useBetAmount('cups', 1);
  const [n, setN] = useState(3);
  const [phase, setPhase] = useState<Phase>('idle');
  const [slots, setSlots] = useState<number[]>([0, 1, 2]);
  const [ballCup, setBallCup] = useState(1);
  const [r, setR] = useState<R | null>(null);
  const [show, setShow] = useState(false);
  const setBalance = useStore((s) => s.setBalance);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  useEffect(() => {
    setSlots(Array.from({ length: n }, (_, i) => i));
    setPhase('idle');
    setR(null);
  }, [n]);

  const play = async () => {
    if (!requireLogin()) return;
    setShow(false);
    setR(null);
    const b = Math.floor(Math.random() * n);
    setBallCup(b);
    setPhase('show');
    sfx.click();
    await sleep(900);
    setBallCup(-1);
    setPhase('shuffle');
    let cur = Array.from({ length: n }, (_, i) => i);
    for (let k = 0; k < 7 + n; k++) {
      const a = Math.floor(Math.random() * n);
      const c = (a + 1 + Math.floor(Math.random() * (n - 1))) % n;
      cur = cur.slice();
      [cur[a], cur[c]] = [cur[c], cur[a]];
      setSlots(cur);
      sfx.whoosh();
      await sleep(260);
      if (!alive.current) return;
    }
    setPhase('pick');
  };

  const pick = async (cup: number) => {
    if (phase !== 'pick') return;
    setPhase('reveal');
    sfx.bet();
    try {
      // the slot index (left→right position) is what the player picked
      const pos = slots.indexOf(cup);
      const res = await api<R>('/games/cups', { body: { amount, cups: n, pick: pos } });
      setBalance(useStore.getState().user!.balance - res.amount);
      // put the ball where the server says
      setBallCup(slots[res.ball]);
      setR(res);
      await sleep(200);
      setBalance(res.balance);
      setShow(true);
      if (res.win) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.5, 30, 1);
        useScene.getState().flash('#b9d6ff');
      } else sfx.lose();
    } catch {
      setPhase('idle');
    }
  };

  const lifted = () => phase === 'show' || (phase === 'reveal' && !!r);
  return (
    <GameShell
      id="cups"
      info={<p>Watch the ball, then follow the cups as they shuffle. Pick the cup hiding the ball to win 0.99 × the number of cups (2 cups 1.98×, 5 cups 4.95×). The ball's final position is decided by the provably-fair roll when you pick.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={phase !== 'idle' && phase !== 'reveal'} />
          <div>
            <Label index="02">Cups</Label>
            <Segmented value={n} onChange={setN} disabled={phase === 'shuffle' || phase === 'pick' || phase === 'show'} options={[2, 3, 4, 5].map((v) => ({ value: v, label: v }))} />
          </div>
          <div>
            <Stat label="Payout" value={`${(0.99 * n).toFixed(2)}×`} />
            <Stat label="Win chance" value={`${(100 / n).toFixed(1)}%`} />
          </div>
          <Button size="xl" className="w-full" onClick={play} disabled={phase === 'shuffle' || phase === 'show' || phase === 'pick'} label={phase === 'pick' ? 'Pick a cup' : 'Shuffle'} data-cursor="GO" />
        </>
      }
    >
      <div className="relative flex h-full min-h-[520px] flex-col items-center justify-center gap-8 p-6">
        <div className="label text-paper/40">{phase === 'pick' ? 'Where is the ball?' : phase === 'shuffle' ? 'Keep your eyes on it…' : phase === 'show' ? 'Here it is' : 'Press shuffle to start'}</div>
        <div className="relative flex w-full max-w-3xl justify-center" style={{ height: 240 }}>
          {Array.from({ length: n }).map((_, cup) => {
            const pos = slots.indexOf(cup);
            const w = Math.min(150, 680 / n);
            const left = `calc(50% + ${(pos - (n - 1) / 2) * (w + 20)}px - ${w / 2}px)`;
            const chosen = !!r && slots[r.pick] === cup;
            return (
              <motion.button
                key={cup}
                onClick={() => pick(cup)}
                disabled={phase !== 'pick'}
                data-cursor={phase === 'pick' ? 'PICK' : undefined}
                className="absolute bottom-0"
                style={{ width: w }}
                animate={{ left }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                whileHover={phase === 'pick' ? { y: -8 } : undefined}
              >
                {ballCup === cup && (
                  <motion.span className="absolute bottom-[14px] left-1/2 h-8 w-8 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#f4ffc9,#d4ff3a_55%,#6f8f10)] shadow-[0_0_20px_#d4ff3a]" />
                )}
                <CupArt lifted={lifted()} chosen={chosen} win={r?.win} />
              </motion.button>
            );
          })}
        </div>
        <div className={cn('h-px w-full max-w-3xl bg-paper/15')} />
        <ResultBand show={show && !!r} tone={r?.win ? 'win' : 'lose'} title={r?.win ? `${r.multiplier}×` : 'Empty cup'} sub={r?.win ? `+${fmt(r.payout)} coins` : 'stake lost'} onClose={() => { setShow(false); setPhase('idle'); }} />
      </div>
    </GameShell>
  );
}
