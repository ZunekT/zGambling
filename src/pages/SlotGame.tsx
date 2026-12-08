import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, BookOpen, Repeat, Zap, Square } from 'lucide-react';
import NumberFlow from '@number-flow/react';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { type SlotConfig, type SlotSymbol, modeLabel } from '@/lib/slots';
import { Reel } from '@/components/slots/Reel';
import { ClusterGrid, type Cell } from '@/components/slots/ClusterGrid';
import { SymbolView } from '@/components/slots/SymbolView';
import { Button } from '@/components/ui/Button';
import { BetInput, useBetAmount } from '@/components/ui/BetInput';
import { Modal } from '@/components/ui/Modal';
import { Segmented } from '@/components/ui/Segmented';
import { PageLoader } from '@/components/layout/AppLayout';
import { showBigWin } from '@/components/BigWin';
import { LiveFeed } from '@/components/LiveFeed';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { burst } from '@/lib/fx';
import LightRays from '@/components/reactbits/LightRays/LightRays';
import GradientText from '@/components/reactbits/GradientText/GradientText';

type Win = { sym: string; count: number; line?: number; ways?: number; win: number; pos: [number, number][]; scatter?: boolean };
type Step = { grid: string[][]; wins: Win[]; win: number };
type Spin = {
  steps: Step[];
  win: number;
  mult?: number;
  scatters: number;
  mults?: { pos: [number, number]; value: number }[];
  multSum?: number;
  retrigger?: number;
};
type SpinResult = {
  multiplier: number;
  scale: number;
  base: Spin;
  freeSpins: Spin[] | null;
  freeSpinsAwarded: number;
  capped: boolean;
  payout: number;
  amount: number;
  balance: number;
};

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(800);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

let keySeq = 0;
const toColumns = (grid: string[][]): Cell[][] => grid.map((col) => col.map((id) => ({ key: `c${keySeq++}`, id })));

export default function SlotGame() {
  const { id } = useParams();
  const [cfg, setCfg] = useState<SlotConfig | null>(null);
  useEffect(() => {
    setCfg(null);
    api<SlotConfig>(`/slots/${id}`).then(setCfg).catch(() => {});
  }, [id]);
  if (!cfg) return <PageLoader />;
  return <Machine key={cfg.id} cfg={cfg} />;
}

function Machine({ cfg }: { cfg: SlotConfig }) {
  const user = useStore((s) => s.user);
  const setBalance = useStore((s) => s.setBalance);
  const [amount, setAmount] = useBetAmount(`slot`, 1);
  const byId = useMemo(() => Object.fromEntries(cfg.symbols.map((s) => [s.id, s])) as Record<string, SlotSymbol>, [cfg]);
  const pool = useMemo(() => cfg.symbols.filter((s) => !s.mult), [cfg]);
  const randomGrid = useCallback(
    () => Array.from({ length: cfg.reels }, () => Array.from({ length: cfg.rows }, () => pool[Math.floor(Math.random() * (pool.length - 2))].id)),
    [cfg, pool]
  );
  const cluster = cfg.mode === 'cluster';
  const theme = cfg.theme;

  const [grid, setGrid] = useState<string[][]>(randomGrid);
  const [columns, setColumns] = useState<Cell[][]>(() => toColumns(grid));
  const [exitMode, setExitMode] = useState<'pop' | 'fall'>('fall');
  const [spinId, setSpinId] = useState(0);
  const [busy, setBusy] = useState(false);
  const [highlight, setHighlight] = useState<Win[] | null>(null);
  const [lineWins, setLineWins] = useState<number[]>([]);
  const [shownWin, setShownWin] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [banner, setBanner] = useState<null | { title: string; sub?: string }>(null);
  const [fs, setFs] = useState<null | { left: number; total: number; win: number; mult?: number }>(null);
  const [multBadges, setMultBadges] = useState<{ pos: [number, number]; value: number }[]>([]);
  const [turbo, setTurbo] = useState(() => localStorage.getItem('zg_turbo') === '1');
  const [autoLeft, setAutoLeft] = useState(0);
  const [autoCount, setAutoCount] = useState(10);
  const [payOpen, setPayOpen] = useState(false);
  const stopAuto = useRef(false);

  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const cellH = Math.floor(Math.min(cluster ? 92 : 124, (width - 32) / cfg.reels));
  const speed = turbo ? 0.45 : 1;

  useEffect(() => localStorage.setItem('zg_turbo', turbo ? '1' : '0'), [turbo]);

  const highlightSet = useMemo(() => (highlight ? new Set(highlight.flatMap((w) => w.pos.map(([r, c]) => `${r}:${c}`))) : null), [highlight]);

  /** Animate one (base or free) spin; returns the coin amount it paid. */
  const playSpin = async (spin: Spin, bet: number, scale: number, inFs: boolean) => {
    setHighlight(null);
    setLineWins([]);
    setMultBadges([]);
    const fsMult = inFs ? spin.mult ?? 1 : 1;
    let paid = 0;
    if (!cluster) {
      const step = spin.steps[0];
      sfx.whoosh();
      setGrid(step.grid);
      setSpinId((s) => s + 1);
      const total = (0.55 + (cfg.reels - 1) * 0.17) * speed + 0.05;
      await sleep(total * 1000);
      if (step.wins.length) {
        setHighlight(step.wins);
        setLineWins([...new Set(step.wins.filter((w) => w.line !== undefined).map((w) => w.line!))]);
        paid = step.win * scale * bet * fsMult;
        sfx.win();
        await sleep(1100 * speed);
      }
      return paid;
    }
    // cluster / tumble
    for (let i = 0; i < spin.steps.length; i++) {
      const step = spin.steps[i];
      if (i === 0) {
        setExitMode('fall');
        sfx.whoosh();
        setColumns(toColumns(step.grid));
        await sleep(650 * speed);
      }
      if (!step.wins.length) break;
      setHighlight(step.wins);
      sfx.win();
      paid += step.win * scale * bet;
      setShownWin((w) => w + step.win * scale * bet);
      await sleep(850 * speed);
      // tumble: remove winners, new symbols drop
      const next = spin.steps[i + 1];
      if (!next) break;
      const remove = new Set(step.wins.flatMap((w) => w.pos.map(([r, c]) => `${r}:${c}`)));
      setExitMode('pop');
      setHighlight(null);
      sfx.explode();
      setColumns((cols) =>
        cols.map((col, r) => {
          const kept = col.filter((_, c) => !remove.has(`${r}:${c}`));
          const fresh = next.grid[r].slice(0, cfg.rows - kept.length).map((id) => ({ key: `c${keySeq++}`, id }));
          return [...fresh, ...kept];
        })
      );
      await sleep(600 * speed);
    }
    if (spin.mults?.length) {
      setMultBadges(spin.mults);
      sfx.gem();
      await sleep(700 * speed);
      if (paid > 0 && spin.multSum) {
        setBanner({ title: `×${spin.multSum}`, sub: 'Multiplier applied!' });
        sfx.bigWin();
        await sleep(1100 * speed);
        setBanner(null);
        const extra = paid * (spin.multSum - 1);
        paid += extra;
        setShownWin((w) => w + extra);
      }
    }
    return paid;
  };

  const spinOnce = async (): Promise<boolean> => {
    if (!requireLogin()) return false;
    if ((user?.balance ?? 0) < amount) {
      sfx.lose();
      return false;
    }
    setBusy(true);
    setShownWin(0);
    sfx.bet();
    try {
      const bal = useStore.getState().user!.balance;
      setBalance(bal - amount);
      const r = await api<SpinResult>(`/slots/${cfg.id}/spin`, { body: { amount } });
      let won = await playSpin(r.base, r.amount, r.scale, false);
      if (!cluster) setShownWin(won);
      if (r.freeSpins?.length) {
        await sleep(400 * speed);
        setBanner({ title: `${cfg.fs?.spins} FREE SPINS`, sub: cfg.fs?.mult ? `All wins ×${cfg.fs.mult}` : 'Multipliers stack up!' });
        sfx.bigWin();
        burst(0.5, 0.4, 1.4);
        await sleep(1800);
        setBanner(null);
        let left = r.freeSpins.length;
        let fsWin = 0;
        setFs({ left, total: r.freeSpinsAwarded, win: 0, mult: cfg.fs?.mult });
        for (const s of r.freeSpins) {
          left -= 1;
          setFs((f) => f && { ...f, left });
          const w = await playSpin(s, r.amount, r.scale, true);
          fsWin += w;
          won += w;
          if (!cluster) setShownWin((x) => x + w);
          setFs((f) => f && { ...f, win: fsWin });
          if (s.retrigger) {
            setBanner({ title: `+${s.retrigger} SPINS`, sub: 'Retrigger!' });
            sfx.bigWin();
            await sleep(1200 * speed);
            setBanner(null);
          }
          await sleep(250 * speed);
        }
        setBanner({ title: 'FEATURE WIN', sub: `${fmt(r.payout)} coins` });
        await sleep(1600);
        setBanner(null);
        setFs(null);
      }
      setShownWin(r.payout);
      setLastWin(r.payout);
      setBalance(r.balance);
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier);
      else if (r.payout > r.amount) burst(0.5, 0.55, 0.6);
      return true;
    } catch {
      useStore.getState().refresh();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const runAuto = async () => {
    stopAuto.current = false;
    for (let i = autoCount; i > 0; i--) {
      setAutoLeft(i);
      const ok = await spinOnce();
      if (!ok || stopAuto.current) break;
      await sleep(250 * speed);
    }
    setAutoLeft(0);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('input,textarea')) {
        e.preventDefault();
        if (!busy && !autoLeft) spinOnce();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // ---------- geometry for overlays ----------
  const pad = 12;
  const boardW = cellH * cfg.reels;
  const boardH = cellH * cfg.rows;
  const linePath = (li: number) =>
    cfg.lines![li].map((row, reel) => `${reel * cellH + cellH / 2},${row * cellH + cellH / 2}`).join(' ');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/slots" className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10 hover:bg-white/10">
          <ArrowLeft size={18} />
        </Link>
        <div className="flex-1">
          <GradientText className="font-display text-3xl font-black md:text-4xl" colors={[theme.from, theme.accent, theme.glow, theme.from]} animationSpeed={5}>
            {cfg.name}
          </GradientText>
          <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-white/50">
            <span>{modeLabel(cfg)}</span>·<span className="capitalize">{cfg.volatility} volatility</span>·<span>RTP {cfg.rtp}%</span>·<span>Max {cfg.maxWin}×</span>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setPayOpen(true)}>
          <BookOpen size={16} /> Paytable
        </Button>
      </div>

      <div
        className="relative overflow-hidden rounded-[2rem] p-3 ring-1 ring-white/10 md:p-6"
        style={{ background: `radial-gradient(ellipse at 50% -10%, ${theme.from}55, transparent 60%), radial-gradient(ellipse at 50% 120%, ${theme.to}aa, transparent 60%), #07050f` }}
      >
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <LightRays raysOrigin="top-center" raysColor={theme.glow} raysSpeed={0.8} lightSpread={1.2} rayLength={1.6} intensity={0.9} maxDevicePixelRatio={1} />
        </div>
        <FloatingDecor symbols={cfg.symbols.filter((s) => s.e).map((s) => s.e!)} />

        {/* machine */}
        <div ref={wrapRef} className="relative mx-auto w-full max-w-[760px]">
          <motion.div
            initial={{ rotateX: 30, opacity: 0, y: 40 }}
            animate={{ rotateX: 0, opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 90, damping: 15 }}
            style={{ transformPerspective: 1400 }}
            className="relative mx-auto"
          >
            {/* cabinet frame */}
            <div
              className="relative mx-auto rounded-[28px] p-[3px]"
              style={{
                width: boardW + pad * 2 + 6,
                background: `linear-gradient(135deg, ${theme.accent}, ${theme.from} 30%, ${theme.to} 70%, ${theme.accent})`,
                boxShadow: `0 0 60px -10px ${theme.glow}, 0 30px 80px -20px #000`,
              }}
            >
              <MarqueeLights color={theme.accent} />
              <div className="relative rounded-[25px] bg-ink-950/90" style={{ padding: pad }}>
                <div
                  className="relative overflow-hidden rounded-2xl"
                  style={{ width: boardW, height: boardH, background: `linear-gradient(180deg, ${theme.to}55, #0a0717 40%, #0a0717 60%, ${theme.to}55)` }}
                >
                  {/* reel separators */}
                  {Array.from({ length: cfg.reels - 1 }).map((_, i) => (
                    <div key={i} className="absolute top-0 h-full w-px bg-white/10" style={{ left: (i + 1) * cellH }} />
                  ))}
                  {!cluster ? (
                    <div className="flex">
                      {grid.map((col, r) => (
                        <div key={r} style={{ width: cellH }}>
                          <Reel cells={col} spinId={spinId} delay={r * 0.17 * speed} duration={0.55 * speed} cellH={cellH} pool={pool} byId={byId} accent={theme.accent} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ClusterGrid columns={columns} cellH={cellH} byId={byId} accent={theme.accent} highlight={highlightSet} speed={speed} exitMode={exitMode} />
                  )}

                  {/* win overlays (lines / ways) */}
                  {!cluster && highlightSet && (
                    <div className="pointer-events-none absolute inset-0">
                      {grid.map((col, r) =>
                        col.map((_, c) => {
                          const hit = highlightSet.has(`${r}:${c}`);
                          return (
                            <motion.div
                              key={`${r}:${c}`}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="absolute"
                              style={{ left: r * cellH, top: c * cellH, width: cellH, height: cellH }}
                            >
                              {hit ? (
                                <motion.div
                                  className="absolute inset-[4%] rounded-[22%]"
                                  animate={{ scale: [1, 1.08, 1] }}
                                  transition={{ duration: 0.6, repeat: Infinity }}
                                  style={{ boxShadow: `0 0 0 2px ${theme.accent}, 0 0 28px ${theme.glow}`, background: `${theme.glow}22` }}
                                />
                              ) : (
                                <div className="absolute inset-0 bg-ink-950/65" />
                              )}
                            </motion.div>
                          );
                        })
                      )}
                      {cfg.lines && lineWins.length > 0 && (
                        <svg className="absolute inset-0" width={boardW} height={boardH}>
                          {lineWins.map((li, k) => (
                            <motion.polyline
                              key={li}
                              points={linePath(li)}
                              fill="none"
                              stroke={k % 2 ? theme.glow : theme.accent}
                              strokeWidth={4}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 0.5, delay: k * 0.08 }}
                              style={{ filter: `drop-shadow(0 0 6px ${theme.glow})` }}
                            />
                          ))}
                        </svg>
                      )}
                    </div>
                  )}

                  {/* multiplier badges (cluster) */}
                  <AnimatePresence>
                    {multBadges.map((m, i) => (
                      <motion.div
                        key={`${m.pos[0]}:${m.pos[1]}:${i}`}
                        initial={{ scale: 0, rotate: -40 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 12, delay: i * 0.1 }}
                        className="pointer-events-none absolute grid place-items-center"
                        style={{ left: m.pos[0] * cellH, top: m.pos[1] * cellH, width: cellH, height: cellH }}
                      >
                        <span className="rounded-lg bg-black/70 px-2 py-0.5 font-display text-lg font-black text-fuchsia-300 shadow-[0_0_20px_#e879f9]">×{m.value}</span>
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {/* banners */}
                  <AnimatePresence>
                    {banner && (
                      <motion.div
                        className="absolute inset-0 z-20 grid place-items-center bg-ink-950/60 backdrop-blur-[2px]"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        <motion.div
                          initial={{ scale: 0.3, rotateX: 90 }}
                          animate={{ scale: 1, rotateX: 0 }}
                          exit={{ scale: 1.5, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 220, damping: 13 }}
                          style={{ transformPerspective: 600 }}
                          className="text-center"
                        >
                          <div
                            className="font-display text-4xl font-black italic md:text-6xl"
                            style={{ background: `linear-gradient(180deg,#fff,${theme.accent})`, WebkitBackgroundClip: 'text', color: 'transparent', filter: `drop-shadow(0 0 24px ${theme.glow})` }}
                          >
                            {banner.title}
                          </div>
                          {banner.sub && <div className="mt-2 font-display text-lg font-bold text-white/85">{banner.sub}</div>}
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>

          {/* HUD */}
          <div className="mt-5 grid grid-cols-3 items-center gap-3">
            <div className="glass rounded-2xl px-4 py-2.5 text-center">
              <div className="text-[10px] font-bold uppercase tracking-widest text-white/40">{fs ? 'Free spins' : 'Last win'}</div>
              <div className="font-mono text-lg font-bold">
                {fs ? (
                  <span style={{ color: theme.accent }}>
                    {fs.left} / {fs.total}
                  </span>
                ) : (
                  <NumberFlow value={lastWin} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
                )}
              </div>
            </div>
            <motion.div
              key={shownWin > 0 ? 'win' : 'idle'}
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className="rounded-2xl px-4 py-2.5 text-center ring-1"
              style={{ background: shownWin > 0 ? `${theme.glow}22` : 'rgba(255,255,255,.03)', borderColor: theme.glow, boxShadow: shownWin > 0 ? `0 0 40px -10px ${theme.glow}` : undefined }}
            >
              <div className="text-[10px] font-bold uppercase tracking-widest text-white/50">Win</div>
              <div className="font-mono text-2xl font-black" style={{ color: shownWin > 0 ? theme.accent : '#ffffff55' }}>
                <NumberFlow value={shownWin} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              </div>
            </motion.div>
            <div className="glass rounded-2xl px-4 py-2.5 text-center">
              <div className="text-[10px] font-bold uppercase tracking-widest text-white/40">{fs ? 'Feature win' : 'Balance'}</div>
              <div className="font-mono text-lg font-bold text-neon-gold">
                <NumberFlow value={fs ? fs.win : user?.balance ?? 0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              </div>
            </div>
          </div>

          {/* controls */}
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="glass rounded-2xl p-4">
              <BetInput value={amount} onChange={setAmount} disabled={busy || autoLeft > 0} />
            </div>
            <div className="glass flex flex-col gap-2 rounded-2xl p-4 md:w-72">
              <motion.button
                whileHover={{ scale: busy ? 1 : 1.03 }}
                whileTap={{ scale: 0.94 }}
                disabled={busy || autoLeft > 0}
                onClick={() => spinOnce()}
                className="relative h-20 overflow-hidden rounded-2xl font-display text-2xl font-black tracking-wider text-white disabled:opacity-60"
                style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, boxShadow: `0 14px 40px -12px ${theme.glow}, inset 0 1px 0 #fff6` }}
              >
                <span className="pointer-events-none absolute inset-0 shine opacity-50" />
                <motion.span className="relative inline-flex items-center gap-2" animate={busy ? { rotate: 360 } : { rotate: 0 }} transition={busy ? { duration: 0.8, repeat: Infinity, ease: 'linear' } : {}}>
                  {busy ? '◎' : 'SPIN'}
                </motion.span>
              </motion.button>
              <div className="flex gap-2">
                <button
                  onClick={() => setTurbo((t) => !t)}
                  className={cn('flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold ring-1 transition', turbo ? 'bg-neon-gold/20 text-neon-gold ring-neon-gold/40' : 'bg-white/5 text-white/60 ring-white/10')}
                >
                  <Zap size={14} /> Turbo
                </button>
                {autoLeft > 0 ? (
                  <button onClick={() => (stopAuto.current = true)} className="flex h-10 flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-neon-red/20 text-xs font-bold text-neon-red ring-1 ring-neon-red/40">
                    <Square size={12} /> Stop ({autoLeft})
                  </button>
                ) : (
                  <button
                    disabled={busy}
                    onClick={runAuto}
                    className="flex h-10 flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-white/5 text-xs font-bold text-white/70 ring-1 ring-white/10 hover:text-white disabled:opacity-50"
                  >
                    <Repeat size={14} /> Auto ×{autoCount}
                  </button>
                )}
              </div>
              <Segmented size="sm" value={autoCount} onChange={setAutoCount} disabled={autoLeft > 0} options={[10, 25, 50, 100].map((v) => ({ value: v, label: v }))} />
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-white/30">Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Space</kbd> to spin</p>
        </div>
      </div>

      <LiveFeed limit={8} />

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title={`${cfg.name} — paytable`} className="max-w-2xl">
        <Paytable cfg={cfg} />
      </Modal>
    </div>
  );
}

function Paytable({ cfg }: { cfg: SlotConfig }) {
  const counts = cfg.mode === 'cluster' ? ['8', '10', '12'] : cfg.reels === 3 ? ['3'] : ['3', '4', '5'];
  return (
    <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1 text-sm" data-lenis-prevent>
      <p className="text-white/60">
        Payouts shown as multiples of your <b className="text-white">total bet</b>.{' '}
        {cfg.mode === 'lines' && `${cfg.lines?.length} fixed paylines, wins pay left to right.`}
        {cfg.mode === 'ways' && `${cfg.ways} ways — matching symbols on adjacent reels from the left, in any row.`}
        {cfg.mode === 'cluster' && '8+ identical symbols anywhere pay. Winning symbols explode and new ones tumble in — chains continue until no win.'}
        {cfg.fs && ` ${cfg.fs.trigger}+ scatters award ${cfg.fs.spins} free spins${cfg.fs.mult ? ` with all wins ×${cfg.fs.mult}` : ''}.`}
        {cfg.mode === 'cluster' && ' Multiplier symbols add up and multiply the total tumble win.'}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {cfg.symbols
          .slice()
          .reverse()
          .map((s) => (
            <div key={s.id} className="flex items-center gap-3 rounded-2xl bg-white/[.04] p-2 ring-1 ring-white/5">
              <div className="h-14 w-14 shrink-0">
                <SymbolView s={s} size={56} accent={cfg.theme.accent} />
              </div>
              <div className="flex-1 font-mono text-xs">
                {s.mult ? (
                  <span className="text-fuchsia-300">×{Math.min(...s.mult)} – ×{Math.max(...s.mult)} multiplier</span>
                ) : s.pays ? (
                  Object.entries(s.pays).map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-white/45">{cfg.mode === 'cluster' && counts.includes(k) ? `${k}+` : `${k}×`}</span>
                      <span className="font-bold text-white">{v}×</span>
                    </div>
                  ))
                ) : null}
                {s.wild && <div className="mt-1 text-[10px] text-white/40">Substitutes all except scatter</div>}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

function MarqueeLights({ color }: { color: string }) {
  const n = 22;
  return (
    <div className="pointer-events-none absolute inset-0">
      {Array.from({ length: n }).map((_, i) => {
        const t = i / n;
        const side = Math.floor(t * 4);
        const f = (t * 4) % 1;
        const pos = [
          { left: `${f * 100}%`, top: 0 },
          { left: '100%', top: `${f * 100}%` },
          { left: `${(1 - f) * 100}%`, top: '100%' },
          { left: 0, top: `${(1 - f) * 100}%` },
        ][side];
        return (
          <motion.span
            key={i}
            className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ ...pos, background: color, boxShadow: `0 0 8px ${color}` }}
            animate={{ opacity: [0.2, 1, 0.2] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: (i % 3) * 0.4 }}
          />
        );
      })}
    </div>
  );
}

function FloatingDecor({ symbols }: { symbols: string[] }) {
  const items = useMemo(
    () => Array.from({ length: 10 }, (_, i) => ({ e: symbols[i % symbols.length], x: Math.random() * 100, y: Math.random() * 100, s: 24 + Math.random() * 40, d: 6 + Math.random() * 8, r: Math.random() * 40 - 20 })),
    [symbols]
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {items.map((it, i) => (
        <motion.span
          key={i}
          className="absolute opacity-15 blur-[1px]"
          style={{ left: `${it.x}%`, top: `${it.y}%`, fontSize: it.s }}
          animate={{ y: [0, -30, 0], rotate: [it.r, -it.r, it.r] }}
          transition={{ duration: it.d, repeat: Infinity, ease: 'easeInOut' }}
        >
          {it.e}
        </motion.span>
      ))}
    </div>
  );
}
