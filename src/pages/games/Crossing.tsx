import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell, ProfileRow } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { ORIGINALS } from '@/lib/games';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { burst } from '@/lib/fx';
import { showBigWin } from '@/components/BigWin';

const meta = ORIGINALS.find((g) => g.id === 'crossing')!;
type Diff = 'easy' | 'medium' | 'hard' | 'extreme';
type Table = Record<Diff, { death: number; lanes: number; multipliers: number[] }>;
type Run = { active: boolean; amount: number; difficulty: Diff; step: number; lanes: number; multiplier: number; nextMultiplier: number | null };

const LANE = 116;
const CARS = ['🚗', '🚕', '🚙', '🚓', '🏎️', '🚐', '🚚'];

function LaneTraffic({ seed, active }: { seed: number; active: boolean }) {
  const car = CARS[seed % CARS.length];
  const dur = 1.4 + ((seed * 37) % 10) / 6;
  const delay = ((seed * 53) % 20) / 10;
  if (!active) return null;
  return (
    <motion.div
      className="absolute left-1/2 text-5xl"
      initial={{ y: -120 }}
      animate={{ y: 620 }}
      transition={{ duration: dur, delay, repeat: Infinity, ease: 'linear', repeatDelay: ((seed * 17) % 10) / 5 }}
      style={{ x: '-50%', rotate: -90, filter: 'drop-shadow(0 0 12px #ff2bd6) drop-shadow(0 10px 6px #000a)' }}
    >
      {car}
    </motion.div>
  );
}

export default function Crossing() {
  const [amount, setAmount] = useBetAmount('crossing', 1);
  const [diff, setDiff] = useState<Diff>('easy');
  const [table, setTable] = useState<Table | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [crash, setCrash] = useState<number | null>(null);
  const [result, setResult] = useState<null | { won: boolean; payout: number; multiplier: number }>(null);
  const [hopKey, setHopKey] = useState(0);
  const user = useStore((s) => s.user);
  const setBalance = useStore((s) => s.setBalance);

  useEffect(() => {
    api<Table>('/games/crossing/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  useEffect(() => {
    if (!user) return;
    api<Run>('/games/crossing/active', { silent: true })
      .then((r) => {
        if (r.active) {
          setRun(r);
          setDiff(r.difficulty);
          setStep(r.step);
        }
      })
      .catch(() => {});
  }, [user]);

  const mults = table?.[diff].multipliers ?? [];
  useEffect(() => {
    if (!run?.active) {
      setStep(0);
      setCrash(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diff]);
  const lanes = mults.length;
  const playing = !!run?.active;

  const start = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setResult(null);
    setCrash(null);
    try {
      const r = await api('/games/crossing/start', { body: { amount, difficulty: diff } });
      sfx.bet();
      setRun(r);
      setStep(0);
      setBalance(r.balance);
    } finally {
      setBusy(false);
    }
  };

  const go = async () => {
    if (!run || busy) return;
    setBusy(true);
    try {
      const r = await api('/games/crossing/step', { body: {} });
      sfx.hop();
      setHopKey((k) => k + 1);
      const next = step + 1;
      setStep(next);
      if (r.crashed) {
        setTimeout(() => {
          setCrash(next);
          sfx.explode();
        }, 280);
        setTimeout(() => {
          setRun(null);
          setBalance(r.balance);
          setResult({ won: false, payout: 0, multiplier: 0 });
          setBusy(false);
        }, 1000);
        return;
      }
      if (!r.active) {
        setRun(null);
        setBalance(r.balance);
        setResult({ won: true, payout: r.payout, multiplier: r.multiplier });
        sfx.win();
        if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier);
        else burst(0.6, 0.5, 1.2);
      } else setRun(r);
      setBusy(false);
    } catch {
      setBusy(false);
    }
  };

  const cashout = async () => {
    setBusy(true);
    try {
      const r = await api('/games/crossing/cashout', { body: {} });
      setRun(null);
      setBalance(r.balance);
      setResult({ won: true, payout: r.payout, multiplier: r.multiplier });
      sfx.coin();
      sfx.win();
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier);
      else burst(0.6, 0.5, 1);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.code === 'ArrowRight' || e.code === 'Space') && playing && !(e.target as HTMLElement).closest('input')) {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const camX = useMemo(() => -Math.max(0, step - 1) * LANE, [step]);
  const current = step > 0 ? mults[step - 1] : 1;

  return (
    <GameShell
      id="crossing"
      title="Neon Crossing"
      emoji={meta.emoji}
      from={meta.from}
      to={meta.to}
      info={
        <>
          <p>Help the chick cross a neon highway. Each lane you survive raises the multiplier — but any lane could be the one where a car shows up.</p>
          <p>Cash out whenever you like. Higher difficulty = deadlier lanes and much bigger multipliers. Keys: <b>→</b> or <b>Space</b> to hop.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label right={table ? `${Math.round(table[diff].death * 100)}% risk / lane` : ''}>Difficulty</Label>
            <Segmented size="sm" value={diff} onChange={setDiff} disabled={playing} options={(['easy', 'medium', 'hard', 'extreme'] as Diff[]).map((d) => ({ value: d, label: d }))} />
          </div>
          {playing && run && (
            <div className="space-y-2">
              <ProfileRow label="Lane" value={`${step} / ${lanes}`} />
              <ProfileRow label="Current" value={<span className="text-win">{current.toFixed(2)}×</span>} />
              <ProfileRow label="Cash out" value={fmt(run.amount * current)} />
            </div>
          )}
          {playing ? (
            <div className="grid grid-cols-2 gap-2">
              <Button size="xl" variant="gold" onClick={go} disabled={busy}>
                Hop →
              </Button>
              <Button size="xl" variant="win" onClick={cashout} disabled={busy || step === 0}>
                Cash out
              </Button>
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={start} loading={busy}>
              Start run 🐥
            </Button>
          )}
          {!playing && table && (
            <p className="text-center text-xs text-white/40">Max {table[diff].multipliers.at(-1)?.toFixed(2)}× after {table[diff].lanes} lanes</p>
          )}
        </>
      }
    >
      <div className="absolute inset-0 overflow-hidden" style={{ perspective: 900 }}>
        <div className="absolute inset-0" style={{ transform: 'rotateX(18deg) scale(1.08)', transformOrigin: '50% 80%' }}>
          <motion.div className="absolute inset-y-0 left-0 flex" animate={{ x: camX }} transition={{ type: 'spring', stiffness: 120, damping: 20 }}>
            {/* sidewalk */}
            <div className="relative h-full shrink-0 bg-[repeating-linear-gradient(0deg,#2a2350_0_46px,#221c44_46px_48px)]" style={{ width: LANE * 1.4 }}>
              <div className="absolute inset-y-0 right-0 w-2 bg-neon-gold shadow-[0_0_20px_#ffd34d]" />
            </div>
            {mults.map((m, i) => {
              const lane = i + 1;
              const passed = lane <= step && crash !== lane;
              const isCrash = crash === lane;
              return (
                <div key={i} className="relative h-full shrink-0 bg-[#100c22]" style={{ width: LANE }}>
                  <div className="absolute inset-y-0 right-0 w-0 border-r-2 border-dashed border-white/15" />
                  {!passed && !isCrash && <LaneTraffic seed={i + 3} active />}
                  {/* multiplier manhole */}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                    <motion.div
                      animate={lane === step + 1 && playing ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                      transition={{ duration: 0.9, repeat: Infinity }}
                      className={cn(
                        'grid h-20 w-20 place-items-center rounded-full font-mono text-sm font-black ring-2',
                        passed ? 'bg-win/20 text-win ring-win/60 shadow-[0_0_30px_-4px_#3dffa2]' : lane === step + 1 && playing ? 'bg-neon-gold/15 text-neon-gold ring-neon-gold/60' : 'bg-white/5 text-white/40 ring-white/10'
                      )}
                    >
                      {m.toFixed(2)}×
                    </motion.div>
                  </div>
                  {passed && (
                    <motion.div initial={{ y: -300, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="absolute inset-x-3 top-6 rounded-lg bg-[repeating-linear-gradient(45deg,#ffd34d_0_10px,#111_10px_20px)] py-1 text-center text-xs font-black text-ink-950 shadow-[0_0_20px_#ffd34d88]">
                      STOP
                    </motion.div>
                  )}
                  {isCrash && (
                    <motion.div initial={{ y: -260 }} animate={{ y: 0 }} transition={{ duration: 0.25, ease: 'easeIn' }} className="absolute left-1/2 top-[calc(50%-70px)] -translate-x-1/2 text-6xl" style={{ rotate: -90 }}>
                      🚚
                    </motion.div>
                  )}
                </div>
              );
            })}
            {/* finish */}
            <div className="relative h-full shrink-0 bg-[repeating-conic-gradient(#fff_0_25%,#111_0_50%)] bg-[length:24px_24px] opacity-80" style={{ width: LANE }} />
          </motion.div>

          {/* chick */}
          <motion.div
            className="absolute top-1/2 z-10 -translate-y-1/2"
            animate={{ left: LANE * 0.7 + (step === 0 ? 0 : LANE * 0.7 + LANE / 2) - 32 }}
            transition={{ type: 'spring', stiffness: 160, damping: 18 }}
          >
            <motion.div key={hopKey} animate={{ y: [0, -46, 0], scaleY: [1, 1.15, 0.85, 1], scaleX: [1, 0.9, 1.15, 1] }} transition={{ duration: 0.35 }} className="relative">
              <div className="absolute -bottom-2 left-1/2 h-3 w-12 -translate-x-1/2 rounded-full bg-black/60 blur-sm" />
              <span className={cn('block text-6xl', crash ? 'opacity-0' : 'drop-shadow-[0_0_20px_#fde047]')}>🐥</span>
              <AnimatePresence>
                {crash && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 2, 1.6] }} className="absolute inset-0 grid place-items-center text-6xl">
                    💥
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-ink-950 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink-950 to-transparent" />
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, scale: 0.5, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn('glass-strong absolute left-1/2 top-8 -translate-x-1/2 rounded-3xl px-8 py-4 text-center', result.won ? 'ring-2 ring-win/60' : 'ring-2 ring-neon-red/60')}
          >
            <div className={cn('font-display text-3xl font-black', result.won ? 'text-win' : 'text-neon-red')}>{result.won ? `${result.multiplier.toFixed(2)}×` : 'SPLAT! 💥'}</div>
            <div className="font-mono text-sm">{result.won ? `+${fmt(result.payout)}` : 'The chick got flattened'}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
