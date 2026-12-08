import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Diff = 'easy' | 'medium' | 'hard' | 'extreme';
type Table = Record<Diff, { death: number; lanes: number; multipliers: number[] }>;
type Run = { active: boolean; amount: number; difficulty: Diff; step: number; lanes: number; multiplier: number; nextMultiplier: number | null };

const LANE = 118;
const CAR_COLORS = ['#ff4d2d', '#ece8df', '#e6c27a', '#b9d6ff', '#d4ff3a', '#3a3a44'];

function Chick({ size = 64, dead }: { size?: number; dead?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="drop-shadow-[0_10px_10px_rgba(0,0,0,.6)]">
      <ellipse cx="32" cy="58" rx="16" ry="3.5" fill="#000" opacity=".45" />
      <path d="M24 52l-3 5M27 52l1 5M40 52l3 5M37 52l-1 5" stroke="#ff7a1a" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="32" cy="36" rx="19" ry="18" fill={dead ? '#8a7a3a' : '#ffd23f'} />
      <ellipse cx="14" cy="38" rx="5" ry="9" fill="#f5bd12" transform="rotate(18 14 38)" />
      <ellipse cx="50" cy="38" rx="5" ry="9" fill="#f5bd12" transform="rotate(-18 50 38)" />
      <path d="M26 17c1-5 4-7 6-7-1 3 0 4 2 5-1-3 1-5 3-5-2 3-1 6-3 8" fill="#f5bd12" />
      {dead ? (
        <path d="M22 29l6 6M28 29l-6 6M36 29l6 6M42 29l-6 6" stroke="#0b0b0c" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="25" cy="32" r="3.4" fill="#0b0b0c" />
          <circle cx="39" cy="32" r="3.4" fill="#0b0b0c" />
          <circle cx="26.2" cy="30.8" r="1.1" fill="#fff" />
          <circle cx="40.2" cy="30.8" r="1.1" fill="#fff" />
        </>
      )}
      <circle cx="20" cy="39" r="3" fill="#ff6a4a" opacity=".55" />
      <circle cx="44" cy="39" r="3" fill="#ff6a4a" opacity=".55" />
      <path d="M28 37l4 5 4-5z" fill="#ff7a1a" />
    </svg>
  );
}

/** Top-down car heading down the screen (headlights at the bottom). */
function Car({ color, truck }: { color: string; truck?: boolean }) {
  const h = truck ? 132 : 92;
  return (
    <svg viewBox={`0 0 56 ${h}`} width={56} height={h} className="drop-shadow-[0_14px_10px_rgba(0,0,0,.7)]">
      <rect x="6" y="2" width="44" height={h - 6} rx={truck ? 4 : 12} fill={color} />
      <rect x="6" y="2" width="44" height={h - 6} rx={truck ? 4 : 12} fill="none" stroke="#000" strokeOpacity=".25" />
      {truck ? (
        <>
          <rect x="9" y="6" width="38" height={h - 50} rx="2" fill="#0b0b0d" opacity=".25" />
          <rect x="10" y={h - 40} width="36" height="16" rx="3" fill="#0d1820" />
        </>
      ) : (
        <>
          <rect x="11" y="16" width="34" height="14" rx="4" fill="#0d1820" />
          <rect x="12" y="34" width="32" height="26" rx="4" fill="#0b0b0d" opacity=".22" />
          <rect x="11" y="62" width="34" height="14" rx="4" fill="#0d1820" />
        </>
      )}
      <rect x="9" y="3" width="10" height="4" rx="1.5" fill="#ff2b2b" />
      <rect x="37" y="3" width="10" height="4" rx="1.5" fill="#ff2b2b" />
      <rect x="9" y={h - 9} width="10" height="4" rx="1.5" fill="#fff6c9" />
      <rect x="37" y={h - 9} width="10" height="4" rx="1.5" fill="#fff6c9" />
    </svg>
  );
}

function LaneTraffic({ seed }: { seed: number }) {
  const color = CAR_COLORS[seed % CAR_COLORS.length];
  const dur = 1.5 + ((seed * 37) % 10) / 6;
  const delay = ((seed * 53) % 20) / 10;
  return (
    <motion.div
      className="absolute left-1/2 -translate-x-1/2"
      initial={{ y: -160 }}
      animate={{ y: 760 }}
      transition={{ duration: dur, delay, repeat: Infinity, ease: 'linear', repeatDelay: ((seed * 17) % 10) / 4 }}
    >
      <Car color={color} truck={seed % 5 === 0} />
      <div className="absolute left-1/2 top-full h-28 w-24 -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,rgba(255,246,201,.22),transparent_70%)]" />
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
          useScene.getState().flash('#ff4d2d');
        }, 260);
        setTimeout(() => {
          setRun(null);
          setBalance(r.balance);
          setResult({ won: false, payout: 0, multiplier: 0 });
          setBusy(false);
        }, 1050);
        return;
      }
      if (!r.active) {
        setRun(null);
        setBalance(r.balance);
        setResult({ won: true, payout: r.payout, multiplier: r.multiplier });
        sfx.win();
        if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Crossing');
        else fx.coins(innerWidth * 0.4, innerHeight * 0.5, 40, 1.1);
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
      useScene.getState().flash('#d4ff3a');
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Crossing');
      else fx.coins(innerWidth * 0.4, innerHeight * 0.5, 34, 1);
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
  const current = step > 0 ? mults[step - 1] ?? 1 : 1;

  return (
    <GameShell
      id="crossing"
      info={
        <>
          <p>Walk the chick across a highway. Each lane survived multiplies the stake — any lane could be the one where a truck shows up.</p>
          <p>Cash out whenever you like. Harder modes mean deadlier lanes and far bigger multipliers. Keys: → or Space to hop.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={table ? `${Math.round(table[diff].death * 100)}% per lane` : ''}>Difficulty</Label>
            <Segmented size="sm" value={diff} onChange={setDiff} disabled={playing} options={(['easy', 'medium', 'hard', 'extreme'] as Diff[]).map((d) => ({ value: d, label: d }))} />
          </div>
          <div>
            <Stat label="Lane" value={`${step} / ${lanes}`} />
            <Stat label="Current" value={`${current.toFixed(2)}×`} tone="acid" />
            <Stat label={playing ? 'Cash out now' : 'Top prize'} value={playing && run ? fmt(run.amount * current) : `${mults.at(-1)?.toFixed(2) ?? '—'}×`} />
          </div>
          {playing ? (
            <div className="grid grid-cols-2 gap-2">
              <Button size="xl" onClick={go} disabled={busy} label="Hop" data-cursor="HOP" />
              <Button size="xl" variant="paper" onClick={cashout} disabled={busy || step === 0} label="Cash" />
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={start} loading={busy} label="Start run" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="absolute inset-0 overflow-hidden" style={{ perspective: 900 }}>
        <div className="absolute inset-[-8%_0_-8%_0]" style={{ transform: 'rotateX(24deg)', transformOrigin: '50% 70%' }}>
          <motion.div className="absolute inset-y-0 left-0 flex" animate={{ x: camX }} transition={{ type: 'spring', stiffness: 110, damping: 20 }}>
            <div className="relative h-full shrink-0 bg-[repeating-linear-gradient(0deg,#1d1d22_0_58px,#18181c_58px_60px)]" style={{ width: LANE * 1.4 }}>
              <div className="absolute inset-y-0 right-0 w-1.5 bg-[repeating-linear-gradient(0deg,#d4ff3a_0_18px,#08080a_18px_36px)]" />
            </div>
            {mults.map((m, i) => {
              const lane = i + 1;
              const passed = lane <= step && crash !== lane;
              const isCrash = crash === lane;
              const next = lane === step + 1 && playing;
              return (
                <div key={i} className={cn('relative h-full shrink-0 transition-colors duration-700', passed ? 'bg-[#121410]' : 'bg-[#0e0e11]')} style={{ width: LANE }}>
                  <div className="absolute inset-y-0 right-0 w-0 border-r-2 border-dashed border-paper/15" />
                  {!passed && !isCrash && <LaneTraffic seed={i + 3} />}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                    <motion.div
                      animate={next ? { scale: [1, 1.1, 1] } : { scale: 1 }}
                      transition={{ duration: 0.9, repeat: Infinity }}
                      className={cn(
                        'grid h-[74px] w-[74px] place-items-center rounded-full border-2 border-dashed',
                        passed ? 'border-acid bg-acid text-ink-0' : next ? 'border-gold text-gold' : 'border-paper/15 text-paper/35'
                      )}
                    >
                      <span className="num text-[13px] font-bold">{m.toFixed(2)}×</span>
                    </motion.div>
                  </div>
                  {passed && (
                    <motion.div initial={{ y: -320, rotate: -8 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="absolute inset-x-2 top-[14%] h-7 rounded-[2px] bg-[repeating-linear-gradient(45deg,#d4ff3a_0_10px,#08080a_10px_20px)] shadow-[0_8px_20px_#000]" />
                  )}
                  {isCrash && (
                    <motion.div initial={{ y: -300 }} animate={{ y: 0 }} transition={{ duration: 0.24, ease: 'easeIn' }} className="absolute left-1/2 top-[calc(50%-150px)] -translate-x-1/2">
                      <Car color="#ff4d2d" truck />
                    </motion.div>
                  )}
                </div>
              );
            })}
            <div className="relative h-full shrink-0 bg-[repeating-conic-gradient(#ece8df_0_25%,#08080a_0_50%)] bg-[length:26px_26px] opacity-80" style={{ width: LANE }} />
          </motion.div>

          <motion.div className="absolute top-1/2 z-10 -translate-y-1/2" animate={{ left: (step === 0 ? LANE * 0.7 : LANE * 1.9) - 34 }} transition={{ type: 'spring', stiffness: 160, damping: 18 }}>
            <motion.div key={hopKey} animate={{ y: [0, -54, 0], scaleY: [1, 1.15, 0.85, 1], scaleX: [1, 0.9, 1.15, 1] }} transition={{ duration: 0.36 }} className="relative">
              <Chick size={68} dead={!!crash} />
              <AnimatePresence>
                {crash && (
                  <>
                    {Array.from({ length: 10 }).map((_, k) => (
                      <motion.span
                        key={k}
                        className="absolute left-1/2 top-1/2 h-2 w-4 rounded-full bg-[#ffd23f]"
                        initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                        animate={{ x: Math.cos(k) * 90, y: Math.sin(k * 1.7) * 70 - 20, rotate: k * 70, opacity: 0 }}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                      />
                    ))}
                  </>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink-1 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink-1 to-transparent" />
      <div className="label pointer-events-none absolute left-4 top-4 text-paper/50">Lane <span className="text-paper">{step}</span> / {lanes} · {diff}</div>
      <AnimatePresence>
        {result && (
          <motion.button
            onClick={() => setResult(null)}
            initial={{ clipPath: 'inset(50% 0 50% 0)' }}
            animate={{ clipPath: 'inset(0% 0 0% 0)' }}
            exit={{ clipPath: 'inset(50% 0 50% 0)' }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            className={cn('absolute inset-x-0 top-[38%] py-5 text-center text-ink-0', result.won ? 'bg-acid' : 'bg-ember')}
          >
            <div className="display text-[clamp(3rem,7vw,6rem)]">{result.won ? `${result.multiplier.toFixed(2)}×` : 'Splat.'}</div>
            <div className="label opacity-70">{result.won ? `+${fmt(result.payout)} coins` : 'the truck won this time'}</div>
          </motion.button>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
