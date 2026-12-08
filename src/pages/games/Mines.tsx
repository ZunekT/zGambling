import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, Stat, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icons';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Game = { active: boolean; amount: number; mines: number; revealed: number[]; multiplier: number; nextMultiplier: number | null };
type Tile = 'hidden' | 'gem' | 'mine' | 'gem-dim' | 'mine-dim';

function GemArt({ dim }: { dim?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-[58%] w-[58%]', dim ? 'opacity-35 saturate-0' : 'drop-shadow-[0_0_14px_rgba(212,255,58,.55)]')}>
      <defs>
        <linearGradient id="gm-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4ffc9" /><stop offset=".5" stopColor="#d4ff3a" /><stop offset="1" stopColor="#6f8f10" /></linearGradient>
      </defs>
      <path d="M16 10h32l10 14-26 32L6 24z" fill="url(#gm-a)" />
      <path d="M6 24h52M16 10l8 14 8-14 8 14 8-14M24 24l8 32 8-32" fill="none" stroke="#08080a" strokeOpacity=".35" strokeWidth="1.4" />
      <path d="M16 10l8 14H6z" fill="#fff" fillOpacity=".35" />
    </svg>
  );
}
function BombArt({ dim }: { dim?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-[60%] w-[60%]', dim ? 'opacity-35' : 'drop-shadow-[0_0_16px_rgba(255,77,45,.6)]')}>
      <circle cx="29" cy="37" r="19" fill="#141417" stroke="#ff4d2d" strokeWidth="2" />
      <circle cx="22" cy="30" r="5" fill="#fff" fillOpacity=".15" />
      <rect x="35" y="14" width="10" height="9" rx="1" transform="rotate(35 40 18)" fill="#8d8d96" />
      <path d="M44 14c3-5 8-6 11-3" fill="none" stroke="#c9b48a" strokeWidth="2.4" strokeLinecap="round" />
      {!dim && <circle cx="56" cy="10" r="3.2" fill="#ffd27a" />}
    </svg>
  );
}

function TileView({ state, onClick, disabled, index, boom }: { state: Tile; onClick: () => void; disabled: boolean; index: number; boom: boolean }) {
  const flipped = state !== 'hidden';
  const dim = state.endsWith('dim');
  const mine = state.startsWith('mine');
  return (
    <motion.button
      initial={{ opacity: 0, y: 30, rotateX: -60 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, x: boom ? [0, -6, 6, -4, 4, 0] : 0 }}
      transition={{ delay: index * 0.018, type: 'spring', stiffness: 260, damping: 20, x: { duration: 0.4 } }}
      whileHover={!flipped && !disabled ? { y: -6, rotateX: 12 } : undefined}
      whileTap={!flipped && !disabled ? { scale: 0.92, y: 2 } : undefined}
      onClick={onClick}
      disabled={disabled || flipped}
      data-cursor={!flipped && !disabled ? 'PICK' : undefined}
      className="group relative aspect-square w-full no-tap"
      style={{ perspective: 600 }}
    >
      <motion.div className="relative h-full w-full preserve-3d" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }}>
        <div className="absolute inset-0 rounded-[4px] border border-paper/12 bg-[linear-gradient(160deg,#24242b,#141418_70%)] backface-hidden shadow-[0_8px_0_#060607,0_14px_24px_-8px_#000] transition-colors group-hover:border-acid/60">
          <div className="absolute inset-[22%] rounded-full border border-paper/[.06]" />
          <span className="absolute left-1.5 top-1 label text-paper/20">{String(index + 1).padStart(2, '0')}</span>
        </div>
        <div
          className={cn('absolute inset-0 grid place-items-center rounded-[4px] border backface-hidden', mine ? 'border-ember/50 bg-[radial-gradient(circle,#3a120b,#120807_70%)]' : 'border-acid/40 bg-[radial-gradient(circle,#1f2a08,#0c0f06_70%)]', dim && 'border-paper/10 bg-ink-2')}
          style={{ transform: 'rotateY(180deg)' }}
        >
          <motion.div className="grid h-full w-full place-items-center" initial={false} animate={flipped && !dim ? { scale: [0.3, 1.25, 1], rotate: [0, -12, 0] } : { scale: 0.85 }} transition={{ duration: 0.5, delay: 0.12 }}>
            {mine ? <BombArt dim={dim} /> : <GemArt dim={dim} />}
          </motion.div>
        </div>
      </motion.div>
    </motion.button>
  );
}

export default function Mines() {
  const [amount, setAmount] = useBetAmount('mines', 1);
  const [mines, setMines] = useState(3);
  const [game, setGame] = useState<Game | null>(null);
  const [tiles, setTiles] = useState<Tile[]>(Array(25).fill('hidden'));
  const [busy, setBusy] = useState(false);
  const [boom, setBoom] = useState<number | null>(null);
  const [result, setResult] = useState<null | { won: boolean; payout: number; multiplier: number }>(null);
  const user = useStore((s) => s.user);
  const setBalance = useStore((s) => s.setBalance);

  useEffect(() => {
    if (!user) return;
    api<Game>('/games/mines/active', { silent: true })
      .then((g) => {
        if (g.active) {
          setGame(g);
          setMines(g.mines);
          setTiles(Array.from({ length: 25 }, (_, i) => (g.revealed.includes(i) ? 'gem' : 'hidden')));
        }
      })
      .catch(() => {});
  }, [user]);

  const start = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setResult(null);
    setBoom(null);
    try {
      const g = await api('/games/mines/start', { body: { amount, mines } });
      sfx.bet();
      setGame(g);
      setBalance(g.balance);
      setTiles(Array(25).fill('hidden'));
    } finally {
      setBusy(false);
    }
  };

  const finish = (r: any, hitTile?: number) => {
    const full: Tile[] = Array.from({ length: 25 }, (_, i) => {
      const isMine = r.minePositions.includes(i);
      if (r.revealed.includes(i)) return isMine ? 'mine' : 'gem';
      return isMine ? 'mine-dim' : 'gem-dim';
    });
    if (hitTile !== undefined) full[hitTile] = 'mine';
    setTiles(full);
    setGame(null);
    setBalance(r.balance);
    setResult({ won: r.won, payout: r.payout, multiplier: r.multiplier });
  };

  const reveal = async (i: number) => {
    if (!game || busy) return;
    setBusy(true);
    try {
      const r = await api('/games/mines/reveal', { body: { tile: i } });
      if (r.hit) {
        setTiles((t) => t.map((x, k) => (k === i ? 'mine' : x)));
        sfx.explode();
        setBoom(i);
        useScene.getState().flash('#ff4d2d');
        setTimeout(() => finish(r, i), 500);
      } else {
        setTiles((t) => t.map((x, k) => (k === i ? 'gem' : x)));
        sfx.gem();
        const el = document.querySelectorAll('#mines-board > button')[i];
        if (el) fx.coinsFrom(el, 6, 0.55);
        if (r.active) setGame(r);
        else {
          finish(r);
          sfx.win();
          if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Mines');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const cashout = async () => {
    setBusy(true);
    try {
      const r = await api('/games/mines/cashout', { body: {} });
      finish(r);
      sfx.coin();
      sfx.win();
      fx.coinsFrom(document.getElementById('mines-board'), 40, 1.2);
      useScene.getState().flash('#d4ff3a');
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Mines');
    } finally {
      setBusy(false);
    }
  };

  const randomPick = () => {
    const hidden = tiles.map((t, i) => (t === 'hidden' ? i : -1)).filter((i) => i >= 0);
    if (hidden.length) reveal(hidden[Math.floor(Math.random() * hidden.length)]);
  };

  const playing = !!game?.active;
  const profit = game ? game.amount * game.multiplier - game.amount : 0;
  const boomCol = boom !== null ? boom % 5 : 2;
  const boomRow = boom !== null ? Math.floor(boom / 5) : 2;

  return (
    <GameShell
      id="mines"
      info={
        <>
          <p>Twenty-five tiles hide gems and bombs. Choose how many bombs (1–24), then flip tiles. Every gem raises the multiplier; a bomb takes the stake.</p>
          <p>Cash out any time after the first gem. More bombs, steeper curve.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label index="02" right={`${25 - mines} gems`}>Bombs</Label>
            <div className="flex items-center gap-3">
              <input type="range" min={1} max={24} value={mines} disabled={playing} onChange={(e) => { setMines(Number(e.target.value)); sfx.tick(); }} className="range flex-1" style={{ background: `linear-gradient(90deg, #ff4d2d ${((mines - 1) / 23) * 100}%, rgba(236,232,223,.12) 0) center / 100% 2px no-repeat` }} />
              <span className="display w-12 text-right text-4xl text-ember">{mines}</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {[1, 3, 5, 10, 24].map((v) => (
                <button key={v} disabled={playing} onClick={() => setMines(v)} className={cn('label h-8 rounded-[2px] border transition', mines === v ? 'border-ember bg-ember text-ink-0' : 'border-paper/10 text-paper/60 hover:border-paper/30')}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          <AnimatePresence>
            {playing && game && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <Stat label="Current" value={`${game.multiplier.toFixed(2)}×`} tone="acid" />
                <Stat label="Next gem" value={game.nextMultiplier ? `${game.nextMultiplier.toFixed(2)}×` : '—'} />
                <Stat label="Profit" value={`${profit >= 0 ? '+' : ''}${fmt(profit)}`} tone={profit >= 0 ? 'acid' : 'ember'} />
              </motion.div>
            )}
          </AnimatePresence>
          {playing ? (
            <div className="grid grid-cols-[1fr_56px] gap-2">
              <Button size="xl" variant="paper" onClick={cashout} disabled={busy || !game?.revealed.length} label={game && game.revealed.length ? `Cash ${fmt(game.amount * game.multiplier)}` : 'Cash out'} />
              <button onClick={randomPick} disabled={busy} className="grid h-16 place-items-center rounded-[3px] border border-paper/15 text-paper/70 transition hover:border-acid hover:text-acid" title="Random tile">
                <Icon.shuffle size={20} />
              </button>
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={start} loading={busy} label="Start" data-cursor="GO" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] items-center justify-center p-4 md:p-10" style={{ perspective: 1400 }}>
        <motion.div
          id="mines-board"
          className="relative grid w-full max-w-[540px] grid-cols-5 gap-2 md:gap-3"
          animate={boom !== null ? { x: [0, -16, 14, -10, 8, -3, 0], y: [0, 8, -6, 4, 0], rotateZ: [0, -1, 1, 0] } : {}}
          transition={{ duration: 0.55 }}
          style={{ rotateX: 16, transformStyle: 'preserve-3d' }}
        >
          {tiles.map((t, i) => (
            <TileView key={i} index={i} state={t} boom={boom === i} disabled={!playing || busy} onClick={() => reveal(i)} />
          ))}
          <AnimatePresence>
            {boom !== null && (
              <motion.div
                key="shock"
                className="pointer-events-none absolute rounded-full border-2 border-ember"
                style={{ left: `${boomCol * 20 + 10}%`, top: `${boomRow * 20 + 10}%`, width: 40, height: 40, marginLeft: -20, marginTop: -20 }}
                initial={{ scale: 0.2, opacity: 1 }}
                animate={{ scale: 18, opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
              />
            )}
          </AnimatePresence>
        </motion.div>
        <AnimatePresence>
          {result && (
            <motion.button
              onClick={() => setResult(null)}
              initial={{ clipPath: 'inset(50% 0 50% 0)' }}
              animate={{ clipPath: 'inset(0% 0 0% 0)' }}
              exit={{ clipPath: 'inset(50% 0 50% 0)' }}
              transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
              className={cn('absolute inset-x-0 top-1/2 -translate-y-1/2 py-6 text-center', result.won ? 'bg-acid text-ink-0' : 'bg-ember text-ink-0')}
            >
              <div className="display text-[clamp(3.5rem,8vw,7rem)]">{result.won ? `${result.multiplier.toFixed(2)}×` : 'Boom.'}</div>
              <div className="label mt-1 opacity-70">{result.won ? `+${fmt(result.payout)} coins · tap to clear` : 'stake lost · tap to clear'}</div>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}
