import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { AutoPanel, useAutoBet } from '@/components/games/AutoBet';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt, sleep } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Risk = 'low' | 'medium' | 'high';
type R = { drawn: number[]; picks: number[]; hits: number[]; multiplier: number; payout: number; amount: number; balance: number };

export default function Keno() {
  const [amount, setAmount] = useBetAmount('keno', 1);
  const [picks, setPicks] = useState<number[]>(() => JSON.parse(localStorage.getItem('zg_keno') ?? '[]'));
  const [risk, setRisk] = useState<Risk>('medium');
  const [table, setTable] = useState<Record<Risk, Record<string, number[]>> | null>(null);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<R | null>(null);
  const [mode, setMode] = useState<'manual' | 'auto'>('manual');
  const setBalance = useStore((s) => s.setBalance);
  useEffect(() => {
    api('/games/keno/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  useEffect(() => localStorage.setItem('zg_keno', JSON.stringify(picks)), [picks]);

  const toggle = (n: number) => {
    if (busy) return;
    sfx.tick();
    setDrawn([]);
    setLast(null);
    setPicks((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length >= 10 ? p : [...p, n]));
  };
  const autoPick = () => {
    const all = Array.from({ length: 40 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    setPicks(all.slice(0, 10));
    setDrawn([]);
    sfx.click();
  };
  const play = async (stakeMul = 1): Promise<number | null> => {
    if (!requireLogin() || !picks.length) return null;
    setBusy(true);
    setDrawn([]);
    setLast(null);
    sfx.bet();
    try {
      const stake = Math.round(amount * stakeMul * 100) / 100;
      const r = await api<R>('/games/keno', { body: { amount: stake, picks, risk } });
      setBalance(useStore.getState().user!.balance - r.amount);
      for (let i = 0; i < r.drawn.length; i++) {
        setDrawn(r.drawn.slice(0, i + 1));
        if (picks.includes(r.drawn[i])) sfx.gem();
        else sfx.tick();
        await sleep(mode === 'auto' ? 60 : 130);
      }
      setLast(r);
      setBalance(r.balance);
      if (r.multiplier >= 10) showBigWin(r.payout, r.multiplier, 'Keno');
      else if (r.multiplier >= 1) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.45, 20, 0.9);
        useScene.getState().flash('#7fd6ff');
      }
      return r.payout - r.amount;
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  };
  const auto = useAutoBet(play);
  const row = table?.[risk]?.[picks.length] ?? [];
  const hits = last ? last.hits.length : drawn.filter((d) => picks.includes(d)).length;
  return (
    <GameShell
      id="keno"
      info={<p>Pick 1 to 10 numbers from 40. Ten numbers are drawn — the more of yours that hit, the bigger the multiplier. Risk changes how steeply the table pays.</p>}
      controls={
        <>
          <Segmented value={mode} onChange={setMode} disabled={auto.running} options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto' }]} />
          <BetInput value={amount} onChange={setAmount} disabled={busy || auto.running} />
          <div>
            <Label index="02">Risk</Label>
            <Segmented value={risk} onChange={setRisk} disabled={busy || auto.running} options={(['low', 'medium', 'high'] as Risk[]).map((r) => ({ value: r, label: r }))} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="line" size="md" disabled={busy || auto.running} onClick={autoPick} label="Auto pick" />
            <Button variant="line" size="md" disabled={busy || auto.running} onClick={() => { setPicks([]); setDrawn([]); }} label="Clear" />
          </div>
          {mode === 'auto' ? (
            <AutoPanel auto={auto} disabled={!picks.length} />
          ) : (
            <Button size="xl" className="w-full" onClick={() => play()} loading={busy} disabled={!picks.length} label={picks.length ? `Draw · ${picks.length} picked` : 'Pick numbers'} data-cursor="DRAW" />
          )}
        </>
      }
    >
      <div className="relative flex h-full min-h-[560px] flex-col justify-between gap-6 p-4 md:p-8">
        <div className="grid grid-cols-8 gap-1.5 md:gap-2">
          {Array.from({ length: 40 }, (_, i) => i + 1).map((n) => {
            const picked = picks.includes(n);
            const hit = picked && drawn.includes(n);
            const miss = !picked && drawn.includes(n);
            return (
              <motion.button
                key={n}
                onClick={() => toggle(n)}
                whileHover={!busy ? { y: -3 } : undefined}
                whileTap={!busy ? { scale: 0.92 } : undefined}
                animate={hit ? { scale: [1, 1.18, 1], rotate: [0, -6, 0] } : {}}
                className={cn(
                  'relative grid aspect-square place-items-center rounded-[4px] border text-sm transition-colors no-tap md:text-base',
                  hit ? 'border-acid bg-acid text-ink-0 shadow-[0_0_24px_-4px_#d4ff3a]' : picked ? 'border-paper bg-paper text-ink-0' : miss ? 'border-ember/50 bg-ember/10 text-ember' : 'border-paper/10 bg-ink-2/80 text-paper/60 hover:border-paper/40'
                )}
              >
                <span className="num font-semibold">{n}</span>
                {miss && <span className="absolute inset-x-2 top-1/2 h-px rotate-45 bg-ember/60" />}
              </motion.button>
            );
          })}
        </div>
        <div>
          <div className="label mb-2 flex justify-between text-paper/40">
            <span>Payout table · {picks.length} pick{picks.length === 1 ? '' : 's'} · {risk}</span>
            <span>{drawn.length ? `${hits} hit${hits === 1 ? '' : 's'}` : ''}</span>
          </div>
          <div className="grid gap-px bg-paper/10" style={{ gridTemplateColumns: `repeat(${Math.max(1, row.length)}, minmax(0,1fr))` }}>
            {row.map((m, h) => (
              <div key={h} className={cn('bg-ink-1 p-2 text-center transition-colors', drawn.length === 10 && h === hits && (m > 0 ? 'bg-acid text-ink-0' : 'bg-ember/30'))}>
                <div className="num text-[13px] font-semibold">{m ? `${m}×` : '—'}</div>
                <div className="label mt-0.5 opacity-50">{h} hit</div>
              </div>
            ))}
            {!row.length && <div className="label bg-ink-1 p-3 text-center text-paper/35">Pick numbers to see the table</div>}
          </div>
          {last && (
            <div className={cn('display mt-4 text-center text-5xl', last.multiplier >= 1 ? 'text-acid' : 'text-paper/30')}>
              {last.multiplier > 0 ? `${last.multiplier}× · +${fmt(last.payout)}` : 'No luck'}
            </div>
          )}
        </div>
      </div>
    </GameShell>
  );
}
