import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { ResultBand } from '@/components/games/ResultBand';
import { useRound } from '@/components/games/useRound';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Round = { you: number; house: number; result: 'win' | 'lose' | 'tie' };
type R = { active: boolean; amount: number; wins: number; rounds: Round[]; multiplier: number; next: number; lost: boolean; payout?: number; balance?: number };
const NAMES = ['Rock', 'Paper', 'Scissors'];

function Hand({ h, size = 120, color = '#ece8df' }: { h: number; size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size}>
      {h === 0 && (
        <g>
          <rect x="22" y="26" width="58" height="50" rx="15" fill={color} />
          <path d="M36 27v17M50 27v17M64 27v17" stroke="#08080a" strokeOpacity=".28" strokeWidth="3" strokeLinecap="round" />
          <path d="M22 50c-8 1-11 9-7 15 4 6 15 7 23 2l6-4" fill={color} stroke="#08080a" strokeOpacity=".28" strokeWidth="3" strokeLinejoin="round" />
          <path d="M40 76v10h34V76" fill={color} />
        </g>
      )}
      {h === 1 && (
        <g>
          <rect x="22" y="14" width="56" height="72" rx="4" fill={color} />
          <path d="M32 30h36M32 42h36M32 54h26" stroke="#08080a" strokeOpacity=".25" strokeWidth="3" />
        </g>
      )}
      {h === 2 && (
        <g>
          <path d="M50 52L24 14M50 52L76 14" stroke={color} strokeWidth="8" strokeLinecap="round" />
          <circle cx="36" cy="70" r="12" fill="none" stroke={color} strokeWidth="7" />
          <circle cx="64" cy="70" r="12" fill="none" stroke={color} strokeWidth="7" />
          <circle cx="50" cy="52" r="5" fill="#08080a" />
        </g>
      )}
    </svg>
  );
}

export default function Rps() {
  const [amount, setAmount] = useBetAmount('rps', 1);
  const [shaking, setShaking] = useState(false);
  const [lastRound, setLastRound] = useState<Round | null>(null);
  const [show, setShow] = useState(false);
  const round = useRound<R>('rps', (r) => {
    setTimeout(() => {
      setShow(true);
      if (r.lost) {
        sfx.lose();
        useScene.getState().flash('#ff4d2d');
      } else {
        sfx.win();
        if (r.multiplier >= 10) showBigWin(r.payout ?? 0, r.multiplier, 'Rock Paper Scissors');
        else fx.coins(innerWidth * 0.4, innerHeight * 0.4, 30, 1.1);
      }
    }, r.lost ? 900 : 0);
  });
  const { state, playing, busy } = round;
  const play = async (hand: number) => {
    if (!playing || busy || shaking) return;
    setLastRound(null);
    setShaking(true);
    for (let i = 0; i < 3; i++) {
      sfx.tick();
      await sleep(220);
    }
    const r = await round.act('play', { hand });
    setShaking(false);
    const lr = r?.rounds[r.rounds.length - 1];
    if (lr) {
      setLastRound(lr);
      if (lr.result === 'win') {
        sfx.gem();
        useScene.getState().flash('#d4ff3a');
      } else if (lr.result === 'tie') sfx.click();
    }
  };
  const ladder = Array.from({ length: 8 }, (_, i) => Math.floor(0.99 * 2 ** (i + 1) * 100) / 100);
  return (
    <GameShell
      id="rps"
      info={<p>Play rock, paper, scissors against the house. Every win doubles your multiplier (1.98×, 3.96×, 7.92×…). A tie replays the round for free; a loss ends the streak. Cash out whenever you like.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Stat label="Streak" value={state?.wins ?? 0} />
            <Stat label="Current" value={`${(state?.multiplier ?? 1).toFixed(2)}×`} tone="acid" />
            <Stat label="Next win" value={`${(state?.next ?? 1.98).toFixed(2)}×`} />
          </div>
          {playing ? (
            <Button size="xl" variant="paper" className="w-full" onClick={() => round.act('cashout')} disabled={busy || shaking || !state?.wins} label={state?.wins ? `Cash ${fmt((state.amount ?? 0) * state.multiplier)}` : 'Win one first'} />
          ) : (
            <Button size="xl" className="w-full" onClick={() => { setShow(false); setLastRound(null); sfx.bet(); round.start({ amount }); }} loading={busy} label="Challenge the house" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col items-center justify-center gap-8 p-6">
        <div className="flex items-center gap-10 md:gap-20">
          <div className="text-center">
            <div className="label mb-2 text-paper/40">You</div>
            <motion.div animate={shaking ? { y: [0, -30, 0] } : { y: 0 }} transition={shaking ? { duration: 0.22, repeat: Infinity } : {}}>
              <Hand h={shaking || !lastRound ? 0 : lastRound.you} color={lastRound?.result === 'win' ? '#d4ff3a' : '#ece8df'} />
            </motion.div>
          </div>
          <div className="display text-5xl text-paper/20">vs</div>
          <div className="text-center">
            <div className="label mb-2 text-paper/40">House</div>
            <motion.div animate={shaking ? { y: [0, -30, 0] } : { y: 0 }} transition={shaking ? { duration: 0.22, repeat: Infinity } : {}} style={{ scaleX: -1 }}>
              <Hand h={shaking || !lastRound ? 0 : lastRound.house} color={lastRound?.result === 'lose' ? '#ff4d2d' : '#ece8df'} />
            </motion.div>
          </div>
        </div>
        <AnimatePresence mode="wait">
          {lastRound && (
            <motion.div key={state?.rounds.length} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className={cn('display text-6xl', lastRound.result === 'win' ? 'text-acid' : lastRound.result === 'lose' ? 'text-ember' : 'text-paper/50')}>
              {lastRound.result === 'tie' ? 'Tie — again' : lastRound.result === 'win' ? 'You win' : 'House wins'}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="grid w-full max-w-xl grid-cols-3 gap-3">
          {NAMES.map((n, i) => (
            <motion.button
              key={n}
              whileHover={playing ? { y: -6 } : undefined}
              whileTap={playing ? { scale: 0.94 } : undefined}
              disabled={!playing || busy || shaking}
              onClick={() => play(i)}
              data-cursor={playing ? n.toUpperCase() : undefined}
              className="group flex flex-col items-center gap-2 rounded-[4px] border border-paper/12 bg-ink-2/80 p-4 transition-colors hover:border-acid disabled:opacity-40"
            >
              <Hand h={i} size={64} />
              <span className="display text-2xl">{n}</span>
            </motion.button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-1">
          {ladder.map((m, i) => (
            <span key={i} className={cn('num px-2 py-1 text-[11px]', (state?.wins ?? 0) > i ? 'bg-acid text-ink-0' : 'border border-paper/10 text-paper/35')}>{m}×</span>
          ))}
        </div>
        <ResultBand show={show && !!state && !state.active} tone={state?.lost ? 'lose' : 'win'} title={state?.lost ? 'Streak over' : `${state?.multiplier.toFixed(2)}×`} sub={state?.lost ? 'stake lost' : `+${fmt(state?.payout ?? 0)} coins`} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
