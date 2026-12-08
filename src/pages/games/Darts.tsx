import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { Tape } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Risk = 'low' | 'medium' | 'high';
type Zone = { z: string; m: number; w: number };
type R = { zone: string; radius: number; angle: number; multiplier: number; payout: number; amount: number; balance: number; betId: number };
const RADII: Record<string, [number, number]> = { bull: [0, 0.09], inner: [0.09, 0.36], ring: [0.36, 0.62], outer: [0.62, 0.97] };
const ZCOL: Record<string, string> = { bull: '#d4ff3a', inner: '#ff4d2d', ring: '#ece8df', outer: '#3a3a44', miss: '#141417' };

export default function Darts() {
  const [amount, setAmount] = useBetAmount('darts', 1);
  const [risk, setRisk] = useState<Risk>('medium');
  const [table, setTable] = useState<Record<Risk, Zone[]> | null>(null);
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState<R | null>(null);
  const [mode, setMode] = useState<'manual' | 'auto'>('manual');
  const [history, setHistory] = useState<{ id: number; label: string; win: boolean }[]>([]);
  const setBalance = useStore((s) => s.setBalance);
  useEffect(() => {
    api('/games/darts/table', { silent: true }).then((t) => setTable(t.zones)).catch(() => {});
  }, []);
  const zones = table?.[risk] ?? [];
  const mOf = (z: string) => zones.find((x) => x.z === z)?.m ?? 0;
  const pOf = (z: string) => {
    const tw = zones.reduce((s, x) => s + x.w, 0);
    return tw ? ((zones.find((x) => x.z === z)?.w ?? 0) / tw) * 100 : 0;
  };
  const throwDart = async (stakeMul = 1): Promise<number | null> => {
    if (!requireLogin()) return null;
    setBusy(true);
    setShot(null);
    sfx.bet();
    try {
      const r = await api<R>('/games/darts', { body: { amount: Math.round(amount * stakeMul * 100) / 100, risk } });
      setBalance(useStore.getState().user!.balance - r.amount);
      sfx.whoosh();
      setShot(r);
      await sleep(mode === 'auto' ? 380 : 620);
      sfx.reelStop();
      setBalance(r.balance);
      setHistory((h) => [{ id: r.betId, label: `${r.multiplier}×`, win: r.multiplier >= 1 }, ...h].slice(0, 14));
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Darts');
      else if (r.multiplier >= 1) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.45, 16, 0.9);
        useScene.getState().flash(ZCOL[r.zone]);
      } else sfx.lose();
      return r.payout - r.amount;
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  };
  const auto = useAutoBet(throwDart);
  const B = 200, BR = 170;
  const px = shot ? B + Math.cos(shot.angle) * shot.radius * BR : B;
  const py = shot ? B + Math.sin(shot.angle) * shot.radius * BR : B;
  return (
    <GameShell
      id="darts"
      info={<p>Throw a dart at the board. Where it lands decides the payout — the bull pays most, the outer ring returns part of the stake, and a miss pays nothing. Risk reshapes the odds and the multipliers.</p>}
      controls={
        <>
          <Segmented value={mode} onChange={setMode} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={busy || auto.running} />
          <div>
            <Label index="02">Risk</Label>
            <Segmented value={risk} onChange={setRisk} disabled={busy || auto.running} options={(['low', 'medium', 'high'] as Risk[]).map((r) => ({ value: r, label: r }))} />
          </div>
          <div className="border-t border-paper/10">
            {['bull', 'inner', 'ring', 'outer', 'miss'].map((z) => (
              <div key={z} className={cn('flex items-center gap-3 border-b border-paper/[.07] px-2 py-1.5 text-[13px]', shot?.zone === z && !busy && 'bg-paper/10')}>
                <span className="h-3 w-3 rounded-full border border-paper/20" style={{ background: ZCOL[z] }} />
                <span className="flex-1 capitalize">{z}</span>
                <span className="label text-paper/40">{pOf(z).toFixed(1)}%</span>
                <span className="num w-14 text-right font-semibold">{mOf(z)}×</span>
              </div>
            ))}
          </div>
          {mode === 'auto' ? <AutoPanel auto={auto} /> : <Button size="xl" className="w-full" onClick={() => throwDart()} loading={busy} label="Throw" data-cursor="THROW" />}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] items-center justify-center" style={{ perspective: 1200 }}>
        <Tape className="absolute right-4 top-4 max-w-[45%]" items={history} />
        <div style={{ transform: 'rotateX(16deg)', transformStyle: 'preserve-3d' }} className="relative">
          <svg viewBox="0 0 400 400" overflow="visible" className="h-[min(78vw,440px)] w-[min(78vw,440px)] drop-shadow-[0_30px_40px_rgba(0,0,0,.7)]">
            <circle cx={B} cy={B} r={196} fill="#0b0b0d" stroke="rgba(236,232,223,.12)" />
            {(['outer', 'ring', 'inner', 'bull'] as const).map((z) => (
              <circle key={z} cx={B} cy={B} r={RADII[z][1] * BR} fill={ZCOL[z]} opacity={z === 'outer' ? 1 : 0.92} stroke="#0b0b0d" strokeWidth="2" />
            ))}
            {Array.from({ length: 20 }).map((_, i) => (
              <line key={i} x1={B} y1={B} x2={B + Math.cos((i * Math.PI) / 10) * BR * 0.97} y2={B + Math.sin((i * Math.PI) / 10) * BR * 0.97} stroke="#0b0b0d" strokeOpacity=".5" strokeWidth="1.2" />
            ))}
            {(['outer', 'ring', 'inner'] as const).map((z) => (
              <text key={z} x={B} y={B - (RADII[z][0] + RADII[z][1]) / 2 * BR + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill={z === 'ring' ? '#08080a' : '#ece8df'} fontFamily="Martian Mono Variable">{mOf(z)}×</text>
            ))}
            <AnimatePresence>
              {shot && (
                <motion.g key={shot.betId}>
                  <motion.circle cx={px} cy={py} r={4} fill="none" stroke="#ece8df" initial={{ r: 4, opacity: 1 }} animate={{ r: 40, opacity: 0 }} transition={{ delay: 0.32, duration: 0.6 }} />
                  <motion.g initial={{ x: 260, y: 300, scale: 3, opacity: 0 }} animate={{ x: 0, y: 0, scale: 1, opacity: 1 }} transition={{ duration: 0.34, ease: 'easeIn' }} style={{ originX: `${px}px`, originY: `${py}px` }}>
                    <line x1={px} y1={py} x2={px + 34} y2={py + 26} stroke="#cfd0d6" strokeWidth="3" strokeLinecap="round" />
                    <path d={`M${px + 30} ${py + 23} l12 -2 l-3 10 z`} fill="#d4ff3a" />
                    <circle cx={px} cy={py} r="3" fill="#ff4d2d" />
                  </motion.g>
                </motion.g>
              )}
            </AnimatePresence>
          </svg>
        </div>
        {shot && !busy && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="pointer-events-none absolute bottom-6 left-0 right-0 text-center">
            <div className={cn('display text-6xl', shot.multiplier >= 1 ? 'text-acid' : 'text-paper/40')}>{shot.zone === 'miss' ? 'Miss' : `${shot.zone} · ${shot.multiplier}×`}</div>
            {shot.payout > 0 && <div className="num text-sm text-paper/60">+{fmt(shot.payout)}</div>}
          </motion.div>
        )}
      </div>
    </GameShell>
  );
}
