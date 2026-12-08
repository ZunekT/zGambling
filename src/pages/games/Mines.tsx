import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Shuffle } from 'lucide-react';
import { GameShell, ProfileRow } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { ORIGINALS } from '@/lib/games';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { burstFrom } from '@/lib/fx';
import { showBigWin } from '@/components/BigWin';

const meta = ORIGINALS.find((g) => g.id === 'mines')!;

type Game = { active: boolean; amount: number; mines: number; revealed: number[]; multiplier: number; nextMultiplier: number | null };
type Tile = 'hidden' | 'gem' | 'mine' | 'gem-dim' | 'mine-dim';

function TileView({ state, onClick, disabled, index, boom }: { state: Tile; onClick: () => void; disabled: boolean; index: number; boom: boolean }) {
  const flipped = state !== 'hidden';
  const dim = state.endsWith('dim');
  const mine = state.startsWith('mine');
  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.3, rotateX: 60 }}
      animate={{ opacity: 1, scale: 1, rotateX: 0, x: boom ? [0, -6, 6, -4, 4, 0] : 0 }}
      transition={{ delay: index * 0.015, type: 'spring', stiffness: 300, damping: 20, x: { duration: 0.4 } }}
      whileHover={!flipped && !disabled ? { y: -5, scale: 1.04 } : undefined}
      whileTap={!flipped && !disabled ? { scale: 0.92 } : undefined}
      onClick={onClick}
      disabled={disabled || flipped}
      className="relative aspect-square w-full perspective-1000 no-tap"
    >
      <motion.div
        className="relative h-full w-full preserve-3d"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      >
        {/* front */}
        <div className="absolute inset-0 rounded-2xl backface-hidden bg-[linear-gradient(160deg,#3b3270,#1e1838_60%,#15102b)] shadow-[inset_0_2px_0_#ffffff22,inset_0_-6px_0_#0006,0_8px_20px_-6px_#000] ring-1 ring-white/10 transition-[filter] hover:brightness-125">
          <div className="absolute inset-[18%] rounded-xl bg-[radial-gradient(circle_at_50%_30%,#8b5cf633,transparent_70%)]" />
        </div>
        {/* back */}
        <div
          className={cn(
            'absolute inset-0 grid place-items-center rounded-2xl backface-hidden ring-1',
            mine ? 'bg-[radial-gradient(circle,#ff3d6e55,#2a0a14_70%)] ring-neon-red/40' : 'bg-[radial-gradient(circle,#3dffa244,#06261a_70%)] ring-win/40',
            dim && 'opacity-40 saturate-50'
          )}
          style={{ transform: 'rotateY(180deg)' }}
        >
          <motion.span
            initial={false}
            animate={flipped && !dim ? { scale: [0.3, 1.3, 1], rotate: [0, -15, 0] } : { scale: 0.8 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className={cn('text-[min(9vw,3rem)] leading-none', !dim && (mine ? 'drop-shadow-[0_0_20px_#ff3d6e]' : 'drop-shadow-[0_0_20px_#3dffa2]'))}
          >
            {mine ? '💣' : '💎'}
          </motion.span>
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
  const [boom, setBoom] = useState(false);
  const [result, setResult] = useState<null | { won: boolean; payout: number; multiplier: number }>(null);
  const user = useStore((s) => s.user);
  const setBalance = useStore((s) => s.setBalance);

  useEffect(() => {
    if (!user) return;
    api<Game>('/games/mines/active', { silent: true }).then((g) => {
      if (g.active) {
        setGame(g);
        setMines(g.mines);
        setTiles(Array.from({ length: 25 }, (_, i) => (g.revealed.includes(i) ? 'gem' : 'hidden')));
      }
    }).catch(() => {});
  }, [user]);

  const start = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    setResult(null);
    setBoom(false);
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

  const reveal = async (i: number, el?: HTMLElement | null) => {
    if (!game || busy) return;
    setBusy(true);
    try {
      const r = await api('/games/mines/reveal', { body: { tile: i } });
      if (r.hit) {
        setTiles((t) => t.map((x, k) => (k === i ? 'mine' : x)));
        sfx.explode();
        setBoom(true);
        setTimeout(() => finish(r, i), 450);
      } else {
        setTiles((t) => t.map((x, k) => (k === i ? 'gem' : x)));
        sfx.gem();
        if (r.active) setGame(r);
        else {
          finish(r);
          sfx.win();
          burstFrom(el ?? null, 1.2);
          if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier);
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
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier);
      else burstFrom(document.getElementById('mines-board'), 1);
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

  return (
    <GameShell
      id="mines"
      title="Mines"
      emoji={meta.emoji}
      from={meta.from}
      to={meta.to}
      info={
        <>
          <p>25 tiles hide gems 💎 and mines 💣. Choose how many mines (1–24), then reveal tiles one by one. Every gem raises your multiplier — hit a mine and you lose the bet.</p>
          <p>Cash out any time after the first gem. More mines = bigger multipliers.</p>
        </>
      }
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={playing || busy} />
          <div>
            <Label right={`${25 - mines} gems`}>Mines</Label>
            <div className="flex items-center gap-3">
              <input type="range" min={1} max={24} value={mines} disabled={playing} onChange={(e) => { setMines(Number(e.target.value)); sfx.tick(); }} className="neon-range flex-1" />
              <span className="grid h-10 w-12 place-items-center rounded-xl bg-neon-red/15 font-mono font-bold text-neon-red ring-1 ring-neon-red/30">{mines}</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {[1, 3, 5, 10, 20].map((v) => (
                <button key={v} disabled={playing} onClick={() => setMines(v)} className={cn('h-8 rounded-lg bg-white/5 text-xs font-bold text-white/70 ring-1 ring-white/10', mines === v && 'bg-neon-red/20 text-white ring-neon-red/40')}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          {playing && game && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-2">
              <ProfileRow label="Current" value={<span className="text-win">{game.multiplier.toFixed(2)}×</span>} />
              <ProfileRow label="Next gem" value={game.nextMultiplier ? `${game.nextMultiplier.toFixed(2)}×` : '—'} />
              <ProfileRow label="Profit" value={<span className={profit >= 0 ? 'text-win' : 'text-neon-red'}>{fmt(profit)}</span>} />
            </motion.div>
          )}
          {playing ? (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Button size="xl" variant="win" onClick={cashout} disabled={busy || !game?.revealed.length}>
                Cash out {game && game.revealed.length > 0 && fmt(game.amount * game.multiplier)}
              </Button>
              <Button size="xl" variant="glass" onClick={randomPick} disabled={busy} title="Random tile">
                <Shuffle size={20} />
              </Button>
            </div>
          ) : (
            <Button size="xl" className="w-full" onClick={start} loading={busy}>
              Start game
            </Button>
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[460px] items-center justify-center p-4 md:p-8">
        <motion.div
          id="mines-board"
          className="grid w-full max-w-[520px] grid-cols-5 gap-2 md:gap-3"
          animate={boom ? { x: [0, -14, 14, -10, 10, -4, 0], rotate: [0, -1, 1, 0] } : {}}
          transition={{ duration: 0.5 }}
          style={{ transformPerspective: 1200, rotateX: 8 }}
        >
          {tiles.map((t, i) => (
            <TileView key={i} index={i} state={t} boom={boom && t === 'mine'} disabled={!playing || busy} onClick={() => reveal(i, document.activeElement as HTMLElement)} />
          ))}
        </motion.div>
        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5, rotateX: 60 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              style={{ transformPerspective: 600 }}
              className={cn('glass-strong absolute rounded-3xl px-8 py-5 text-center', result.won ? 'ring-2 ring-win/60 shadow-[0_0_60px_-10px_#3dffa2]' : 'ring-2 ring-neon-red/60 shadow-[0_0_60px_-10px_#ff3d6e]')}
              onClick={() => setResult(null)}
            >
              <div className={cn('font-display text-4xl font-black', result.won ? 'text-win' : 'text-neon-red')}>{result.won ? `${result.multiplier.toFixed(2)}×` : 'BOOM 💥'}</div>
              <div className="mt-1 font-mono text-lg font-bold">{result.won ? `+${fmt(result.payout)}` : 'Better luck next time'}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}
