import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { type SlotConfig, type SlotSymbol, modeLabel, useSlots } from '@/lib/slots';
import { CylinderReel, rowGeometry, windowHeight } from '@/components/slots/CylinderReel';
import { ClusterGrid, type Cell } from '@/components/slots/ClusterGrid';
import { SymbolView, Minted } from '@/components/slots/SymbolView';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icons';
import { CoinIcon } from '@/components/ui/Coins';
import { PageLoader } from '@/components/layout/AppLayout';
import { showBigWin } from '@/components/BigWin';
import { LiveTable } from '@/components/LiveTable';
import { cn, fmt, sleep } from '@/lib/utils';
import { clean, shade, symbolColor } from '@/lib/symbols';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { usePrefs } from '@/lib/prefs';

type Win = { sym: string; count: number; line?: number; ways?: number; win: number; pos: [number, number][]; scatter?: boolean; mult?: number; rtl?: boolean };
type WildMult = { pos: [number, number]; value: number };
type Step = {
  grid: string[][]; wins: Win[]; win: number; pre?: string[][]; expanded?: number[]; wildMults?: WildMult[]; sticky?: [number, number][]; cascade?: number;
  /** mystery boxes on `pre` all turned into this symbol */
  mysteryAs?: string;
  /** walking wilds on this spin's grid */
  walking?: [number, number][];
};
type Spin = { steps: Step[]; win: number; mult?: number; multNext?: number; scatters: number; mults?: { pos: [number, number]; value: number }[]; multSum?: number; retrigger?: number };
type SpinResult = {
  multiplier: number; scale: number; base: Spin; freeSpins: Spin[] | null; freeSpinsAwarded: number; capped: boolean; payout: number; amount: number; balance: number;
  /** base bet the round was played at (a bought round's stake is bet × buyCost) */
  bet?: number; buy?: boolean; buyCost?: number; roundMultiplier?: number;
};
type Walker = { id: number; r: number; c: number };

const LEVELS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 10000];

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(900);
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
  const all = useSlots();
  useEffect(() => {
    api<SlotConfig>(`/slots/${id}`).then(setCfg).catch(() => {});
    if (id) usePrefs.getState().trackPlay(`slot:${id}`);
  }, [id]);
  if (!cfg) return <PageLoader />;
  const idx = all?.findIndex((s) => s.id === cfg.id) ?? 0;
  return <Machine key={cfg.id} cfg={cfg} index={idx} />;
}

function Machine({ cfg, index }: { cfg: SlotConfig; index: number }) {
  const user = useStore((s) => s.user);
  const setBalance = useStore((s) => s.setBalance);
  const [level, setLevel] = useState(() => Number(localStorage.getItem('zg_slot_level') ?? 3));
  const amount = LEVELS[Math.min(LEVELS.length - 1, Math.max(0, level))];
  useEffect(() => localStorage.setItem('zg_slot_level', String(level)), [level]);

  const byId = useMemo(() => Object.fromEntries(cfg.symbols.map((s) => [s.id, s])) as Record<string, SlotSymbol>, [cfg]);
  const pool = useMemo(() => cfg.symbols.filter((s) => !s.mult), [cfg]);
  /** tumbling grid (pay-anywhere or connected clusters) instead of cylinder reels */
  const cluster = cfg.mode === 'cluster' || cfg.mode === 'adjacent';
  const wildSym = useMemo(() => cfg.symbols.find((s) => s.wild), [cfg]);
  const t = cfg.theme;
  const randomGrid = useCallback(
    () => Array.from({ length: cfg.reels }, () => Array.from({ length: cfg.rows }, () => pool[Math.floor(Math.random() * Math.max(1, pool.length - 2))].id)),
    [cfg, pool]
  );

  const [grid, setGrid] = useState<string[][]>(randomGrid);
  const [columns, setColumns] = useState<Cell[][]>(() => toColumns(grid));
  const [exitMode, setExitMode] = useState<'pop' | 'fall'>('fall');
  const [spinId, setSpinId] = useState(0);
  const [busy, setBusy] = useState(false);
  const [wins, setWins] = useState<Win[]>([]);
  const [focus, setFocus] = useState<number>(-1);
  const [highlight, setHighlight] = useState<Win[] | null>(null);
  const [shownWin, setShownWin] = useState(0);
  const [banner, setBanner] = useState<null | { title: string; sub?: string }>(null);
  const [fs, setFs] = useState<null | { left: number; total: number; win: number; mult?: number }>(null);
  const [multBadges, setMultBadges] = useState<{ pos: [number, number]; value: number }[]>([]);
  const [expanded, setExpanded] = useState<{ reel: number; row: number }[]>([]);
  const [wildBadges, setWildBadges] = useState<WildMult[]>([]);
  const [sticky, setSticky] = useState<[number, number][]>([]);
  const [cascade, setCascade] = useState(1);
  const [walkers, setWalkers] = useState<Walker[]>([]);
  const walkerSeq = useRef(0);
  const [reveal, setReveal] = useState<{ cells: [number, number][]; as: string } | null>(null);
  const [multBump, setMultBump] = useState(0);
  const [buyOpen, setBuyOpen] = useState(false);
  const buyCost = cfg.buyCost ?? 0;
  const buyPrice = Math.round(amount * buyCost * 100) / 100;
  const stickyCount = useRef(0);
  const fav = usePrefs((s) => s.favs.includes(`slot:${cfg.id}`));
  const [turbo, setTurbo] = useState(() => localStorage.getItem('zg_turbo') === '1');
  const [autoLeft, setAutoLeft] = useState(0);
  const [autoCount, setAutoCount] = useState(10);
  const [payOpen, setPayOpen] = useState(false);
  const [msg, setMsg] = useState<React.ReactNode>(null);
  const stopAuto = useRef(false);

  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const markers = cfg.mode === 'lines' && cfg.reels === 5;
  const cellH = Math.floor(Math.min(cluster ? (cfg.rows >= 7 ? 84 : 96) : 140, (width - (markers ? 84 : 24)) / cfg.reels));
  const speed = turbo ? 0.45 : 1;
  const geom = useMemo(() => (cluster ? null : rowGeometry(cfg.rows, cellH)), [cluster, cfg.rows, cellH]);
  useEffect(() => localStorage.setItem('zg_turbo', turbo ? '1' : '0'), [turbo]);

  // cycle through individual wins when idle (like a real cabinet)
  useEffect(() => {
    if (busy || wins.length === 0) return;
    let i = -1;
    setFocus(-1);
    const tick = () => {
      i = i + 1 >= wins.length ? -1 : i + 1;
      setFocus(i);
    };
    const iv = setInterval(tick, i === -1 ? 1400 : 1000);
    return () => clearInterval(iv);
  }, [busy, wins]);

  useEffect(() => {
    if (busy || !wins.length) return;
    if (focus === -1) setHighlight(wins);
    else setHighlight([wins[focus]]);
  }, [focus, wins, busy]);

  const shown = highlight;
  const highlightSet = useMemo(() => (shown ? new Set(shown.flatMap((w) => w.pos.map(([r, c]) => `${r}:${c}`))) : null), [shown]);
  const activeLines = useMemo(() => new Set((shown ?? []).filter((w) => w.line !== undefined).map((w) => w.line!)), [shown]);

  const winMessage = (w: Win, scale: number, bet: number) => (
    <span className="flex items-center gap-2">
      {w.line !== undefined ? `Line ${w.line + 1}${w.rtl ? ' ←' : cfg.bothWays ? ' →' : ''}` : w.scatter ? 'Scatter' : w.ways ? `${w.ways} ways` : 'Cluster'} ·
      <span className="inline-flex h-5 w-5 items-center justify-center"><Minted text={clean(byId[w.sym]?.e) || byId[w.sym]?.t || '?'} color={symbolColor(cfg, byId[w.sym])} size={16} font={byId[w.sym]?.t ? 'serif' : 'glyph'} /></span>
      × {w.count}{w.mult ? ` · wild ×${w.mult}` : ''} · pays <span className="text-acid">{fmt(w.win * scale * bet)}</span>
    </span>
  );
  const lastScale = useRef(1);
  const lastBet = useRef(amount);
  useEffect(() => {
    if (busy) return;
    if (!wins.length) return;
    if (focus === -1) setMsg(<span>{wins.length} win{wins.length > 1 ? 's' : ''} · total <span className="text-acid">{fmt(shownWin)}</span></span>);
    else setMsg(winMessage(wins[focus], lastScale.current, lastBet.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, wins, busy]);

  /** Animate one base/free spin, returns paid coins. */
  const playSpin = async (spin: Spin, bet: number, scale: number, inFs: boolean) => {
    setHighlight(null);
    setWins([]);
    setMultBadges([]);
    const fsMult = inFs ? spin.mult ?? 1 : 1;
    let paid = 0;
    if (!cluster) {
      const step = spin.steps[0] as Step;
      sfx.whoosh();
      setExpanded([]);
      setWildBadges([]);
      // walking wilds step one reel to the left while the reels spin; the ones on the first reel walk off
      if (inFs && cfg.walkingWilds) setWalkers((ws) => ws.map((w) => ({ ...w, r: w.r - 1 })).filter((w) => w.r >= 0));
      setGrid(step.pre ?? step.grid);
      setSpinId((s) => s + 1);
      const dur = 0.62 * speed + (cfg.reels - 1) * 0.16 * speed + 0.2;
      await sleep(dur * 1000);
      let landed = step.pre ?? step.grid;
      if (step.pre && step.mysteryAs) {
        const as = step.mysteryAs;
        const cells: [number, number][] = [];
        step.pre.forEach((col, r) => col.forEach((id, c) => byId[id]?.mystery && cells.push([r, c])));
        setReveal({ cells, as });
        sfx.gem();
        useScene.getState().flash(t.glow);
        setMsg(<span>{cells.length} mystery {cells.length > 1 ? 'boxes reveal' : 'box reveals'} · <span style={{ color: t.accent }}>{byId[as]?.wild ? 'WILD' : clean(byId[as]?.e) || byId[as]?.t}</span></span>);
        await sleep(820 * speed);
        landed = step.pre.map((col) => col.map((id) => (byId[id]?.mystery ? as : id)));
        setGrid(landed);
        setReveal(null);
        await sleep(240 * speed);
      }
      if (inFs && step.walking) {
        const onGrid = step.walking;
        setWalkers((ws) => {
          const have = new Set(ws.map((w) => `${w.r}:${w.c}`));
          const add = onGrid.filter(([r, c]) => !have.has(`${r}:${c}`)).map(([r, c]) => ({ id: walkerSeq.current++, r, c }));
          if (add.length) sfx.gem();
          return [...ws, ...add];
        });
      }
      if (inFs && step.sticky) {
        if (step.sticky.length > stickyCount.current) sfx.gem();
        stickyCount.current = step.sticky.length;
        setSticky(step.sticky);
      }
      if (step.pre && step.expanded?.length) {
        const pre = landed;
        setExpanded(step.expanded.map((reel) => ({ reel, row: Math.max(0, pre[reel].findIndex((id) => byId[id]?.wild)) })));
        sfx.bigWin();
        useScene.getState().flash(t.glow);
        setMsg(<span>Wild expands{step.expanded.length > 1 ? ` on ${step.expanded.length} reels` : ''}</span>);
        await sleep(560 * speed);
        setGrid(step.grid);
        await sleep(300 * speed);
      }
      if (step.wildMults?.length) {
        setWildBadges(step.wildMults);
        sfx.gem();
        await sleep(480 * speed);
      }
      if (step.wins.length) {
        setHighlight(step.wins);
        paid = step.win * scale * bet * fsMult;
        sfx.win();
        fx.coins(innerWidth / 2, innerHeight * 0.45, Math.min(40, 8 + step.wins.length * 4), 0.8);
        setMsg(<span>Win <span className="text-acid">{fmt(paid)}</span>{fsMult > 1 ? ` · ×${fsMult} free-spin multiplier` : ''}</span>);
        await sleep(1100 * speed);
      }
      return paid;
    }
    for (let i = 0; i < spin.steps.length; i++) {
      const step = spin.steps[i];
      if (i === 0) {
        setExitMode('fall');
        sfx.whoosh();
        setColumns(toColumns(step.grid));
        await sleep(700 * speed);
      }
      if (!step.wins.length) break;
      const casc = (step as Step).cascade ?? 1;
      setCascade(casc);
      if (casc > 1) useScene.getState().flash(t.glow);
      setHighlight(step.wins);
      sfx.win();
      paid += step.win * scale * bet;
      setShownWin((w) => w + step.win * scale * bet);
      setMsg(<span>Tumble {i + 1}{casc > 1 ? ` · cascade ×${casc}` : ''} · pays <span className="text-acid">{fmt(step.win * scale * bet)}</span></span>);
      await sleep(850 * speed);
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
      await sleep(620 * speed);
    }
    if (spin.mults?.length) {
      setMultBadges(spin.mults);
      sfx.gem();
      await sleep(700 * speed);
      if (paid > 0 && spin.multSum) {
        setBanner({ title: `×${spin.multSum}`, sub: 'Multipliers combined' });
        sfx.bigWin();
        useScene.getState().flash('#f0abfc');
        await sleep(1100 * speed);
        setBanner(null);
        const extra = paid * (spin.multSum - 1);
        paid += extra;
        setShownWin((w) => w + extra);
      }
    }
    return paid;
  };

  const spinOnce = async (buy = false): Promise<boolean> => {
    if (!requireLogin()) return false;
    const cost = buy ? buyPrice : amount;
    if ((user?.balance ?? 0) < cost) {
      sfx.lose();
      setMsg(<span className="text-ember">Not enough coins for {buy ? 'the feature' : 'this stake'}</span>);
      return false;
    }
    setBusy(true);
    setShownWin(0);
    setWins([]);
    setCascade(1);
    setMsg(<span>Good luck<motion.span animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity, duration: 1 }}>…</motion.span></span>);
    sfx.bet();
    try {
      setBalance(useStore.getState().user!.balance - cost);
      const r = await api<SpinResult>(`/slots/${cfg.id}/${buy ? 'buy' : 'spin'}`, { body: { amount } });
      const bet = r.bet ?? amount;
      lastScale.current = r.scale;
      lastBet.current = bet;
      if (buy) {
        setBanner({ title: 'Feature bought', sub: `${fmt(r.amount)} coins · ${cfg.fs?.trigger} scatters guaranteed` });
        sfx.bigWin();
        await sleep(1100);
        setBanner(null);
      }
      let won = await playSpin(r.base, bet, r.scale, false);
      if (!cluster) setShownWin(won);
      let finalWins = r.base.steps[r.base.steps.length - 1]?.wins.length ? r.base.steps.flatMap((s) => s.wins) : [];
      if (r.freeSpins?.length) {
        await sleep(400 * speed);
        setBanner({ title: `${cfg.fs?.spins} free spins`, sub: fsSub(cfg) });
        sfx.bigWin();
        useScene.getState().flash(t.glow);
        useScene.getState().warp();
        fx.coins(innerWidth / 2, innerHeight / 2, 50, 1.2);
        await sleep(1900);
        setBanner(null);
        let left = r.freeSpins.length;
        let fsWin = 0;
        setFs({ left, total: r.freeSpinsAwarded, win: 0, mult: cfg.fsMultiplier ? 1 : cfg.fs?.mult });
        for (const s of r.freeSpins) {
          left -= 1;
          const m = s.mult ?? cfg.fs?.mult;
          setFs((f) => f && { ...f, left, mult: m });
          setMsg(<span>Free spin {r.freeSpinsAwarded - left} of {r.freeSpinsAwarded}{m && m > 1 ? ` · ×${m}` : ''}</span>);
          const w = await playSpin(s, bet, r.scale, true);
          fsWin += w;
          won += w;
          if (!cluster) setShownWin((x) => x + w);
          setFs((f) => f && { ...f, win: fsWin });
          if (cfg.fsMultiplier && s.multNext && s.multNext > (s.mult ?? 1)) {
            const next = s.multNext;
            setFs((f) => f && { ...f, mult: next });
            setMultBump((b) => b + 1);
            sfx.gem();
            useScene.getState().flash(t.accent);
            setMsg(<span>Multiplier rises to <span style={{ color: t.accent }}>×{next}</span></span>);
            await sleep(650 * speed);
          }
          if (s.retrigger) {
            setBanner({ title: `+${s.retrigger} spins`, sub: 'Retriggered' });
            sfx.bigWin();
            await sleep(1200 * speed);
            setBanner(null);
          }
          finalWins = s.steps.flatMap((x) => x.wins);
          await sleep(250 * speed);
        }
        setBanner({ title: 'Feature over', sub: `${fmt(r.payout)} coins` });
        await sleep(1600);
        setBanner(null);
        setFs(null);
        setSticky([]);
        setWalkers([]);
        stickyCount.current = 0;
        setCascade(1);
      }
      setShownWin(r.payout);
      setBalance(r.balance);
      if (!cluster) setWins(finalWins);
      const x = r.payout / bet;
      if (buy ? r.payout >= r.amount * 2 : r.multiplier >= 10) showBigWin(r.payout, Math.round(x * 100) / 100, cfg.name);
      if (!finalWins.length || cluster) setMsg(r.payout > 0 ? <span>Paid <span className="text-acid">{fmt(r.payout)}</span></span> : <span className="text-paper/40">No win · Space to spin again</span>);
      return true;
    } catch {
      useStore.getState().refresh();
      setMsg(null);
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
      await sleep(300 * speed);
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

  const boardW = cellH * cfg.reels;
  const boardH = cluster ? cellH * cfg.rows : windowHeight(cfg.rows, cellH);
  const rowY = (r: number) => (geom ? boardH / 2 + geom[r].y : r * cellH + cellH / 2);
  const rowH = (r: number) => (geom ? geom[r].h : cellH);
  const linePath = (li: number) => cfg.lines![li].map((row, reel) => `${reel * cellH + cellH / 2},${rowY(row)}`).join(' ');
  const markerRows = (side: 0 | 1) => {
    const out: number[][] = Array.from({ length: cfg.rows }, () => []);
    cfg.lines?.forEach((l, i) => out[side === 0 ? l[0] : l[l.length - 1]].push(i));
    return out;
  };

  return (
    <div className="mx-auto max-w-[1500px] px-3 pt-4 md:px-8">
      <svg width="0" height="0" className="absolute">
        <filter id="zg-vblur" x="0" y="-10%" width="100%" height="120%">
          <feGaussianBlur stdDeviation="0 7" />
        </filter>
      </svg>

      {/* breadcrumb */}
      <div className="label mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-paper/10 pb-3 text-paper/45">
        <div className="flex items-center gap-3">
          <Link to="/slots" className="group flex items-center gap-2 text-paper/70 hover:text-acid">
            <Icon.arrow size={14} className="rotate-180 transition-transform group-hover:-translate-x-1" /> Slots
          </Link>
          <span>/</span>
          <span>S—{String(index + 1).padStart(2, '0')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span>{modeLabel(cfg)}</span>
          <span>{cfg.volatility} volatility</span>
          <span>RTP {cfg.rtp}%</span>
          <span>Max {cfg.maxWin}×</span>
          <button onClick={() => setPayOpen(true)} className="flex items-center gap-1.5 text-paper/80 hover:text-acid">
            <Icon.info size={14} /> Paytable
          </button>
          <button
            onClick={() => {
              sfx.click();
              usePrefs.getState().toggleFav(`slot:${cfg.id}`);
            }}
            className={cn('flex items-center gap-1.5 hover:text-acid', fav ? 'text-acid' : 'text-paper/80')}
          >
            {fav ? <Icon.starFill size={14} /> : <Icon.star size={14} />} {fav ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>

      {/* cabinet */}
      <div
        className="relative overflow-hidden rounded-[6px] border border-paper/15"
        style={{ background: `linear-gradient(180deg, ${shade(t.to, 0.55)} 0%, #0e0e11 38%, #0b0b0d 100%)` }}
      >
        <div className="stripes pointer-events-none absolute inset-0 opacity-50" />
        {/* LED strip */}
        <div className="relative flex h-1.5 overflow-hidden">
          {Array.from({ length: 48 }).map((_, i) => (
            <motion.span
              key={i}
              className="flex-1 border-r border-black/40"
              style={{ background: t.accent }}
              animate={{ opacity: [0.15, 1, 0.15] }}
              transition={{ duration: fs ? 0.5 : busy ? 0.8 : 2.4, repeat: Infinity, delay: (i % 8) * (fs ? 0.06 : 0.12) }}
            />
          ))}
        </div>
        <div className="relative flex flex-wrap items-end justify-between gap-4 px-4 pb-3 pt-4 md:px-7">
          <div className="flex flex-wrap items-baseline gap-x-5">
            <h1 className="display text-[clamp(2.6rem,5vw,4.4rem)]" style={{ textShadow: `0 0 40px ${t.glow}55` }}>{cfg.name}</h1>
            <div className="serif text-xl text-paper/55">{cfg.tagline}</div>
          </div>
          <AnimatePresence>
            {cascade > 1 && (
              <motion.div key={cascade} initial={{ scale: 1.6, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }} className="rounded-[3px] border px-4 py-2" style={{ borderColor: t.glow, boxShadow: `0 0 30px ${t.glow}66` }}>
                <div className="label text-paper/50">Cascade</div>
                <div className="display text-4xl" style={{ color: t.glow }}>×{cascade}</div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex items-stretch gap-2">
            <AnimatePresence>
              {fs && cfg.fsMultiplier && (
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-[3px] border px-4 py-2"
                  style={{ borderColor: t.accent, boxShadow: `0 0 30px ${t.glow}66` }}
                >
                  <div className="label text-paper/50">Multiplier{cfg.fsMultMax ? ` · max ×${cfg.fsMultMax}` : ''}</div>
                  {/* only the number pops when it climbs, so the badge never shifts the layout */}
                  <motion.div
                    key={multBump}
                    initial={{ scale: multBump ? 1.7 : 1, rotate: multBump ? -8 : 0 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 14 }}
                    className="display origin-left text-4xl"
                    style={{ color: t.accent }}
                  >
                    ×{fs.mult ?? 1}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {fs && (
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="rounded-[3px] px-4 py-2 text-ink-0" style={{ background: t.accent }}>
                  <div className="label opacity-60">Free spins</div>
                  <div className="display text-4xl">{fs.total - fs.left}/{fs.total}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div ref={wrapRef} className="relative mx-auto w-full max-w-[860px] px-2 pb-4 md:px-4">
          <div className="relative mx-auto flex justify-center" style={{ width: boardW + (markers ? 84 : 0) }}>
            {markers && <LineMarkers rows={markerRows(0)} rowY={rowY} active={activeLines} accent={t.accent} side="l" />}
            {/* reel window */}
            <div
              className="relative overflow-hidden rounded-[4px]"
              style={{
                width: boardW,
                height: boardH,
                background: '#060607',
                boxShadow: `0 0 0 1px ${shade(t.accent, 0.5)}66, 0 0 0 6px #0b0b0d, 0 0 0 7px rgba(236,232,223,.12), inset 0 0 60px rgba(0,0,0,.8), 0 30px 80px -20px #000`,
              }}
            >
              {!cluster ? (
                <div className="flex">
                  {grid.map((col, r) => (
                    <div key={r} style={{ width: cellH }} className={cn(r > 0 && 'border-l border-black/60')}>
                      <CylinderReel cells={col} spinId={spinId} reel={r} delay={r * 0.16 * speed} duration={0.62 * speed} cellH={cellH} cfg={cfg} byId={byId} pool={pool} />
                    </div>
                  ))}
                </div>
              ) : (
                <ClusterGrid columns={columns} cellH={cellH} byId={byId} cfg={cfg} highlight={highlightSet} speed={speed} exitMode={exitMode} />
              )}

              {/* highlights for cylinders */}
              {!cluster && highlightSet && (
                <div className="pointer-events-none absolute inset-0">
                  {grid.map((col, r) =>
                    col.map((_, c) => {
                      const hit = highlightSet.has(`${r}:${c}`);
                      return (
                        <div key={`${r}:${c}`} className="absolute" style={{ left: r * cellH, top: rowY(c) - rowH(c) / 2, width: cellH, height: rowH(c) }}>
                          {hit ? (
                            <motion.div
                              className="absolute inset-[5%] rounded-[4px]"
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: [1, 1.05, 1] }}
                              transition={{ scale: { duration: 0.7, repeat: Infinity }, opacity: { duration: 0.2 } }}
                              style={{ boxShadow: `0 0 0 2px ${t.accent}, 0 0 30px ${t.glow}aa, inset 0 0 20px ${t.glow}55` }}
                            />
                          ) : (
                            <div className="absolute inset-0 bg-ink-0/60" />
                          )}
                        </div>
                      );
                    })
                  )}
                  {cfg.lines && activeLines.size > 0 && (
                    <svg className="absolute inset-0" width={boardW} height={boardH}>
                      {[...activeLines].map((li, k) => (
                        <motion.polyline
                          key={`${li}-${focus}`}
                          points={linePath(li)}
                          fill="none"
                          stroke={k % 2 ? t.glow : t.accent}
                          strokeWidth={3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.45, delay: k * 0.06 }}
                          style={{ filter: `drop-shadow(0 0 6px ${t.glow})` }}
                        />
                      ))}
                    </svg>
                  )}
                </div>
              )}

              {/* sticky wilds held in place during free spins */}
              {!cluster && wildSym && (
                <AnimatePresence>
                  {sticky.map(([r, c]) => (
                    <motion.div
                      key={`st${r}:${c}`}
                      className="pointer-events-none absolute z-[4]"
                      style={{ left: r * cellH, top: rowY(c) - rowH(c) / 2, width: cellH, height: rowH(c) }}
                      initial={{ scale: 1.35, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                    >
                      <div className="absolute inset-[4%] grid place-items-center overflow-hidden rounded-[4px] p-[6%]" style={{ background: `linear-gradient(180deg, ${shade(t.to, 0.7)}, ${shade(t.to, 0.35)})`, boxShadow: `0 0 0 2px ${t.glow}, 0 0 26px ${t.glow}99` }}>
                        <SymbolView s={wildSym} size={Math.min(cellH, rowH(c))} cfg={cfg} />
                      </div>
                      <span className="label absolute left-[8%] top-[8%] rounded-[2px] px-1 text-[9px] font-bold text-ink-0" style={{ background: t.glow }}>Sticky</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {/* walking wilds: they keep their identity so each one visibly steps one reel to the left */}
              {!cluster && wildSym && (
                <AnimatePresence>
                  {walkers.map((w) => (
                    <motion.div
                      key={`wk${w.id}`}
                      className="pointer-events-none absolute z-[4]"
                      style={{ top: rowY(w.c) - rowH(w.c) / 2, width: cellH, height: rowH(w.c) }}
                      initial={{ left: w.r * cellH, scale: 1.35, opacity: 0 }}
                      animate={{ left: w.r * cellH, scale: 1, opacity: 1 }}
                      exit={{ left: (w.r - 1) * cellH, opacity: 0 }}
                      transition={{ left: { duration: 0.55 * speed, ease: [0.65, 0, 0.35, 1] }, default: { type: 'spring', stiffness: 420, damping: 18 } }}
                    >
                      <div className="absolute inset-[4%] grid place-items-center overflow-hidden rounded-[4px] p-[6%]" style={{ background: `linear-gradient(180deg, ${shade(t.to, 0.7)}, ${shade(t.to, 0.35)})`, boxShadow: `0 0 0 2px ${t.accent}, 0 0 26px ${t.glow}99` }}>
                        <SymbolView s={wildSym} size={Math.min(cellH, rowH(w.c))} cfg={cfg} />
                      </div>
                      <span className="label absolute left-[8%] top-[8%] flex items-center gap-0.5 rounded-[2px] px-1 text-[9px] font-bold text-ink-0" style={{ background: t.accent }}>
                        ← Walks
                      </span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {/* mystery boxes flip over to the symbol they all share */}
              <AnimatePresence>
                {reveal?.cells.map(([r, c], i) => (
                  <motion.div
                    key={`mx${r}:${c}`}
                    className="pointer-events-none absolute z-[5]"
                    style={{ left: r * cellH, top: rowY(c) - rowH(c) / 2, width: cellH, height: rowH(c), perspective: 600 }}
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <motion.div
                      className="absolute inset-[4%] grid place-items-center overflow-hidden rounded-[4px] p-[6%]"
                      style={{ background: `linear-gradient(180deg, ${shade(t.to, 0.75)}, ${shade(t.to, 0.4)})`, boxShadow: `0 0 0 2px ${t.accent}, 0 0 34px ${t.glow}` }}
                      initial={{ rotateY: 90, scale: 0.9 }}
                      animate={{ rotateY: 0, scale: [0.9, 1.08, 1] }}
                      transition={{ duration: 0.5 * speed, delay: i * 0.05 * speed, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {byId[reveal.as] && <SymbolView s={byId[reveal.as]} size={Math.min(cellH, rowH(c))} cfg={cfg} />}
                    </motion.div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* expanding wilds: the wild grows from where it landed to cover the reel */}
              <AnimatePresence>
                {expanded.map((e) => (
                  <motion.div
                    key={`x${e.reel}`}
                    className="pointer-events-none absolute top-0 z-[5]"
                    style={{ left: e.reel * cellH, width: cellH, height: boardH, transformOrigin: `50% ${rowY(e.row)}px` }}
                    initial={{ scaleY: rowH(e.row) / boardH, opacity: 0.4 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55 * speed, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div className="absolute inset-[3px] rounded-[4px]" style={{ boxShadow: `0 0 0 2px ${t.accent}, 0 0 40px ${t.glow}aa, inset 0 0 36px ${t.glow}55`, background: `linear-gradient(180deg, ${t.glow}26, transparent 30%, transparent 70%, ${t.glow}26)` }} />
                    <motion.div className="absolute inset-x-[3px] h-1/3" style={{ background: `linear-gradient(180deg, transparent, ${t.accent}40, transparent)` }} animate={{ top: ['-33%', '100%'] }} transition={{ duration: 1.3, repeat: Infinity, ease: 'linear' }} />
                    <span className="label absolute inset-x-0 bottom-1.5 text-center text-[10px] font-bold" style={{ color: t.accent }}>Wild reel</span>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* wild multipliers */}
              <AnimatePresence>
                {wildBadges.map((m, i) => (
                  <motion.div
                    key={`wm${m.pos[0]}:${m.pos[1]}`}
                    className="pointer-events-none absolute z-[6] flex items-end justify-end p-[6%]"
                    style={{ left: m.pos[0] * cellH, top: rowY(m.pos[1]) - rowH(m.pos[1]) / 2, width: cellH, height: rowH(m.pos[1]) }}
                    initial={{ scale: 0, rotate: -35 }}
                    animate={{ scale: 1, rotate: 0 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 14, delay: i * 0.08 }}
                  >
                    <span className="display rounded-[2px] px-1.5 text-[clamp(1.2rem,2.4vw,1.9rem)] leading-tight text-ink-0" style={{ background: t.accent, boxShadow: `0 0 18px ${t.glow}` }}>×{m.value}</span>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* cluster multipliers */}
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
                    <span className="display rounded-[2px] bg-paper px-2 text-3xl text-ink-0">×{m.value}</span>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* banners */}
              <AnimatePresence>
                {banner && (
                  <motion.div className="absolute inset-0 z-20 grid place-items-center bg-ink-0/75" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} exit={{ scaleY: 0 }} transition={{ duration: 0.45, ease: [0.76, 0, 0.24, 1] }} className="w-full py-6 text-center text-ink-0" style={{ background: t.accent }}>
                      <div className="display text-[clamp(2.6rem,7vw,5.5rem)]">{banner.title}</div>
                      {banner.sub && <div className="label mt-1 opacity-70">{banner.sub}</div>}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {markers && <LineMarkers rows={markerRows(1)} rowY={rowY} active={activeLines} accent={t.accent} side="r" />}
          </div>
        </div>

        {/* message bar */}
        <div className="relative flex min-h-11 items-center justify-between gap-4 border-t border-paper/10 bg-ink-0/60 px-4 md:px-7">
          <AnimatePresence mode="wait">
            <motion.div key={String(focus) + String(busy) + String(wins.length) + String(!!fs)} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.2 }} className="label text-paper/75">
              {msg ?? <span className="text-paper/40">Place your bet · Space to spin</span>}
            </motion.div>
          </AnimatePresence>
          <div className="label hidden text-right text-paper/30 sm:block">{featureLine(cfg)}</div>
        </div>
      </div>

      {/* control deck */}
      <div className="mt-3 grid gap-3 rounded-[6px] border border-paper/10 bg-ink-1/90 p-3 md:grid-cols-[1fr_auto_1fr] md:items-center md:p-4">
        <div className="flex flex-wrap items-stretch gap-3">
          <div className="flex-1">
            <div className="label mb-1.5 text-paper/40">Stake</div>
            <div className="flex h-14 items-stretch rounded-[3px] border border-paper/12 bg-ink-0/70">
              <button disabled={busy || !!autoLeft} onClick={() => { sfx.click(); setLevel((l) => Math.max(0, l - 1)); }} className="w-12 text-xl text-paper/50 hover:bg-paper/5 hover:text-paper disabled:opacity-30">−</button>
              <div className="flex flex-1 items-center justify-center gap-2 border-x border-paper/10">
                <CoinIcon className="h-[18px] w-[18px]" />
                <span className="num text-xl font-semibold"><NumberFlow value={amount} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} /></span>
              </div>
              <button disabled={busy || !!autoLeft} onClick={() => { sfx.click(); setLevel((l) => Math.min(LEVELS.length - 1, l + 1)); }} className="w-12 text-xl text-paper/50 hover:bg-paper/5 hover:text-paper disabled:opacity-30">+</button>
            </div>
          </div>
          <div className="w-28 sm:w-32">
            <div className="label mb-1.5 text-paper/40">Win</div>
            <div className={cn('num flex h-14 items-center justify-end rounded-[3px] border px-3 text-xl font-semibold transition-colors', shownWin > 0 ? 'border-acid/60 text-acid' : 'border-paper/10 text-paper/30')}>
              <NumberFlow value={shownWin} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
            </div>
          </div>
          {buyCost > 0 && (
            <div className="w-full sm:w-36">
              <div className="label mb-1.5 text-paper/40">Feature</div>
              <button
                disabled={busy || !!autoLeft}
                onClick={() => {
                  sfx.click();
                  if (requireLogin()) setBuyOpen(true);
                }}
                className="group relative flex h-14 w-full flex-col items-center justify-center overflow-hidden rounded-[3px] border text-ink-0 transition disabled:opacity-40"
                style={{ background: `linear-gradient(135deg, ${t.accent}, ${shade(t.glow, 0.85)})`, borderColor: shade(t.accent, 1.2) }}
                title={`Buy ${cfg.fs?.spins} free spins for ${buyCost}× your bet`}
              >
                <span className="absolute inset-y-0 -left-1/2 w-1/3 rotate-12 animate-shine bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                <span className="label relative font-bold">Buy bonus</span>
                <span className="num relative text-[13px] font-semibold">{fmt(buyPrice)}</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            onClick={() => setTurbo((x) => !x)}
            className={cn('grid h-12 w-12 place-items-center rounded-full border transition', turbo ? 'border-acid bg-acid/15 text-acid' : 'border-paper/15 text-paper/50 hover:text-paper')}
            title="Turbo"
          >
            <Icon.bolt size={18} />
          </button>
          <motion.button
            data-cursor="SPIN"
            whileTap={{ scale: 0.92 }}
            disabled={busy || !!autoLeft}
            onClick={() => spinOnce()}
            className="relative grid h-24 w-24 place-items-center rounded-full text-ink-0 disabled:cursor-wait"
            style={{ background: `radial-gradient(circle at 35% 30%, #f4ffc9, ${t.accent} 45%, ${shade(t.accent, 0.55)} 100%)`, boxShadow: `0 0 0 6px #0b0b0d, 0 0 0 7px ${t.accent}55, 0 18px 40px -10px ${t.accent}aa, inset 0 -6px 12px rgba(0,0,0,.25)` }}
          >
            <motion.span animate={busy ? { rotate: 360 } : { rotate: 0 }} transition={busy ? { duration: 0.6, repeat: Infinity, ease: 'linear' } : { duration: 0.3 }}>
              <Icon.spin size={40} strokeWidth={2.2} />
            </motion.span>
            {!busy && <span className="absolute inset-0 animate-ping rounded-full border opacity-20" style={{ borderColor: t.accent, animationDuration: '2.4s' }} />}
          </motion.button>
          {autoLeft > 0 ? (
            <button onClick={() => (stopAuto.current = true)} className="grid h-12 w-12 place-items-center rounded-full border border-ember bg-ember/15 text-ember" title="Stop autoplay">
              <span className="num text-xs font-bold">{autoLeft}</span>
            </button>
          ) : (
            <button disabled={busy} onClick={runAuto} className="grid h-12 w-12 place-items-center rounded-full border border-paper/15 text-paper/50 transition hover:text-paper disabled:opacity-30" title={`Autoplay ×${autoCount}`}>
              <Icon.repeat size={18} />
            </button>
          )}
        </div>

        <div className="flex items-end justify-end gap-3">
          <div>
            <div className="label mb-1.5 text-paper/40">Autoplay</div>
            <div className="flex h-14 rounded-[3px] border border-paper/12 bg-ink-0/70 p-1">
              {[10, 25, 50, 100].map((n) => (
                <button key={n} disabled={!!autoLeft} onClick={() => setAutoCount(n)} className={cn('num w-11 rounded-[2px] text-xs transition', autoCount === n ? 'bg-paper text-ink-0' : 'text-paper/50 hover:text-paper')}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="text-right">
            <div className="label mb-1.5 text-paper/40">Balance</div>
            <div className="num flex h-14 items-center text-xl font-semibold text-paper">
              <NumberFlow value={user?.balance ?? 0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-10">
        <LiveTable limit={8} />
      </div>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} kicker={`(Paytable) — ${modeLabel(cfg)}`} title={cfg.name} className="max-w-3xl">
        <Paytable cfg={cfg} />
      </Modal>
      {buyCost > 0 && (
        <Modal open={buyOpen} onClose={() => setBuyOpen(false)} kicker="(Bonus buy) — skip the wait" title="Buy the feature">
          <p className="serif text-xl leading-snug text-paper/70">
            Pay {buyCost}× your bet and the next round lands with {cfg.fs?.trigger} scatters: {cfg.fs?.spins} free spins{cfg.fs?.mult ? ` with every win ×${cfg.fs.mult}` : cfg.fsMultiplier ? ' with the rising multiplier' : ''}, guaranteed.
          </p>
          <div className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-[3px] bg-paper/10 text-center">
            {[
              { l: 'Bet', v: fmt(amount) },
              { l: 'Cost', v: `${buyCost}×` },
              { l: 'You pay', v: fmt(buyPrice) },
            ].map((x) => (
              <div key={x.l} className="bg-ink-1 p-3">
                <div className="label text-paper/40">{x.l}</div>
                <div className="num mt-1 text-lg font-semibold">{x.v}</div>
              </div>
            ))}
          </div>
          <p className="label mt-4 text-paper/40">Same {cfg.rtp}% return as a normal spin, all of it packed into one round. Wins are paid at your bet of {fmt(amount)}.</p>
          <div className="mt-5 flex gap-2">
            <button onClick={() => setBuyOpen(false)} className="label h-12 flex-1 rounded-[3px] border border-paper/15 text-paper/70 transition hover:border-paper/40 hover:text-paper">Cancel</button>
            <button
              disabled={(user?.balance ?? 0) < buyPrice}
              onClick={() => {
                setBuyOpen(false);
                spinOnce(true);
              }}
              className="label h-12 flex-[2] rounded-[3px] font-bold text-ink-0 transition disabled:opacity-40"
              style={{ background: t.accent }}
            >
              {(user?.balance ?? 0) < buyPrice ? 'Not enough coins' : `Buy for ${fmt(buyPrice)}`}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function LineMarkers({ rows, rowY, active, accent, side }: { rows: number[][]; rowY: (r: number) => number; active: Set<number>; accent: string; side: 'l' | 'r' }) {
  return (
    <div className={cn('relative w-[42px]', side === 'l' ? 'mr-0' : 'ml-0')}>
      {rows.map((ids, r) => (
        <div key={r} className={cn('absolute flex w-full flex-wrap gap-[2px] px-1', side === 'l' ? 'justify-end' : 'justify-start')} style={{ top: rowY(r) - 22 }}>
          {ids.map((li) => (
            <span
              key={li}
              className="num grid h-[13px] w-[16px] place-items-center rounded-[2px] text-[8px] transition-colors"
              style={active.has(li) ? { background: accent, color: '#08080a' } : { background: 'rgba(236,232,223,.06)', color: 'rgba(236,232,223,.35)' }}
            >
              {li + 1}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function Paytable({ cfg }: { cfg: SlotConfig }) {
  return (
    <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1" data-lenis-prevent>
      <p className="serif text-xl leading-snug text-paper/70">
        Payouts are multiples of your total stake.{' '}
        {cfg.mode === 'lines' && (cfg.bothWays ? `${cfg.lines?.length} fixed lines pay both ways — left to right and right to left. A full line pays once.` : `${cfg.lines?.length} fixed lines pay left to right.`)}
        {cfg.mode === 'ways' && `${cfg.ways} ways — adjacent reels from the left, any row.`}
        {cfg.mode === 'cluster' && 'Eight or more of a symbol anywhere pays; winners tumble away and chains continue.'}
        {cfg.mode === 'adjacent' && 'Five or more identical symbols touching horizontally or vertically form a cluster; winners tumble away and chains continue.'}
        {cfg.expandWild && ' A wild that lands expands to cover its whole reel.'}
        {cfg.wildMult && ` Wilds carry a random ×${Math.min(...cfg.wildMult)}–×${Math.max(...cfg.wildMult)} multiplier for every win they complete.`}
        {cfg.stickyWilds && ' During free spins every wild that lands stays in place until the feature ends.'}
        {cfg.walkingWilds && ' During free spins every wild that lands stays and walks one reel to the left on each spin until it leaves the reels.'}
        {cfg.mysteryWild !== undefined && ` Mystery boxes land, then all of them turn into the same symbol${cfg.mysteryWild > 0 ? ' — now and then the wild' : ''}.`}
        {cfg.fsMultiplier && ` Free spins start at ×1 and every winning free spin raises the multiplier by one${cfg.fsMultMax ? `, up to ×${cfg.fsMultMax}` : ''}.`}
        {cfg.cascadeMult && ` Each consecutive cascade raises the win multiplier by one (×1, ×2, ×3…)${cfg.cascadeBase ? '' : ' during free spins'}.`}
        {cfg.fs && ` ${cfg.fs.trigger}+ scatters award ${cfg.fs.spins} free spins${cfg.fs.mult ? `, every win ×${cfg.fs.mult}` : ''}.`}
        {cfg.buyCost && ` Bonus buy: ${cfg.buyCost}× your bet starts the free spins straight away.`}
      </p>
      <div className="grid gap-px bg-paper/10 sm:grid-cols-2">
        {cfg.symbols
          .slice()
          .reverse()
          .map((s) => (
            <div key={s.id} className="flex items-center gap-4 bg-ink-1 p-3">
              <div className="h-16 w-16 shrink-0">
                <SymbolView s={s} size={64} cfg={cfg} />
              </div>
              <div className="num flex-1 text-xs">
                {s.mult ? (
                  <span className="text-fuchsia-300">×{Math.min(...s.mult)} – ×{Math.max(...s.mult)} multiplier</span>
                ) : s.pays ? (
                  Object.entries(s.pays).map(([k, v]) => (
                    <div key={k} className="flex justify-between border-b border-paper/[.05] py-0.5 last:border-0">
                      <span className="text-paper/40">{isTumble(cfg) && !s.scatter ? `${k}+` : `${k}×`}</span>
                      <span className="font-semibold">{v}×</span>
                    </div>
                  ))
                ) : null}
                {s.wild && <div className="label mt-1 text-paper/35">Substitutes all but scatter</div>}
                {s.mystery && <div className="label mt-1 text-paper/35">Every box turns into the same symbol</div>}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

const isTumble = (cfg: SlotConfig) => cfg.mode === 'cluster' || cfg.mode === 'adjacent';

function fsSub(cfg: SlotConfig) {
  if (cfg.fsMultiplier) return `Every winning spin raises the multiplier${cfg.fsMultMax ? ` · up to ×${cfg.fsMultMax}` : ''}`;
  if (cfg.walkingWilds) return `Wilds walk one reel left every spin${cfg.fs?.mult ? ` · every win ×${cfg.fs.mult}` : ''}`;
  if (cfg.fs?.mult) return `Every win ×${cfg.fs.mult}${cfg.expandWild ? ' · wilds expand' : cfg.wildMult ? ' · wild multipliers' : ''}`;
  if (cfg.stickyWilds) return 'Every wild sticks until the end';
  if (cfg.cascadeMult) return 'Cascades multiply every win';
  return 'Multipliers stack up';
}

function featureLine(cfg: SlotConfig) {
  const extra = (cfg.features ?? []).filter((f) => !['Free spins', 'Pay anywhere', 'Connected clusters'].includes(f));
  const parts = [cfg.fs && `${cfg.fs.trigger}+ scatters = ${cfg.fs.spins} free spins`, ...extra].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Classic · no features';
}
