import { useEffect, useRef, useState } from 'react';
import { animate, motion } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { BetInput, Label, useBetAmount } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { ResultBand } from '@/components/games/ResultBand';
import { api } from '@/lib/api';
import { useStore, requireLogin } from '@/lib/store';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { showBigWin } from '@/components/BigWin';

type Tier = 'bronze' | 'silver' | 'gold' | 'diamond';
type Item = { m: number; w: number; rarity: string };
type R = { tier: Tier; index: number; item: Item; multiplier: number; payout: number; amount: number; balance: number };
const TIER_COL: Record<Tier, string> = { bronze: '#c08457', silver: '#cfd0d6', gold: '#e6c27a', diamond: '#7fd6ff' };
const RAR_COL: Record<string, string> = {
  Scrap: '#3a3a44', Common: '#6b6b75', Uncommon: '#ece8df', Rare: '#7fd6ff', Epic: '#b99bff', Legendary: '#e6c27a', Mythic: '#ff4d2d', Relic: '#d4ff3a', Ancient: '#ffffff',
};
const ITEM_W = 132;
const WIN_AT = 54;

function pickWeighted(items: Item[]) {
  const tw = items.reduce((s, i) => s + i.w, 0);
  let r = Math.random() * tw;
  for (const it of items) if ((r -= it.w) < 0) return it;
  return items[items.length - 1];
}

function ItemCard({ it, glow }: { it: Item; glow?: boolean }) {
  const c = RAR_COL[it.rarity] ?? '#ece8df';
  return (
    <div className={cn('relative flex h-[150px] shrink-0 flex-col justify-between border bg-ink-1 p-3 transition-shadow', glow && 'shadow-[0_0_40px_-4px_var(--c)]')} style={{ width: ITEM_W - 8, borderColor: `${c}66`, ['--c' as string]: c }}>
      <div className="absolute inset-x-0 bottom-0 h-1/2 opacity-30" style={{ background: `linear-gradient(transparent, ${c})` }} />
      <span className="label relative" style={{ color: c }}>{it.rarity}</span>
      <span className="display relative text-5xl">{it.m}×</span>
    </div>
  );
}

export default function Cases() {
  const [amount, setAmount] = useBetAmount('cases', 1);
  const [tier, setTier] = useState<Tier>('silver');
  const [table, setTable] = useState<Record<Tier, Item[]> | null>(null);
  const [strip, setStrip] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<R | null>(null);
  const [show, setShow] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const setBalance = useStore((s) => s.setBalance);
  useEffect(() => {
    api('/games/cases/table', { silent: true }).then(setTable).catch(() => {});
  }, []);
  const items = table?.[tier] ?? [];
  useEffect(() => {
    if (items.length) setStrip(Array.from({ length: 64 }, () => pickWeighted(items)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier, table]);

  const open = async () => {
    if (!requireLogin() || !items.length) return;
    setBusy(true);
    setShow(false);
    sfx.bet();
    try {
      const res = await api<R>('/games/cases', { body: { amount, tier } });
      setBalance(useStore.getState().user!.balance - res.amount);
      const s = Array.from({ length: 64 }, () => pickWeighted(items));
      s[WIN_AT] = res.item;
      setStrip(s);
      setR(res);
      const el = track.current!;
      const w = wrap.current!.clientWidth;
      const jitter = (Math.random() - 0.5) * (ITEM_W - 30);
      const to = -(WIN_AT * ITEM_W - w / 2 + ITEM_W / 2 + jitter);
      el.style.transform = 'translateX(0px)';
      let lastIdx = 0;
      await animate(0, to, {
        duration: 6,
        ease: [0.08, 0.6, 0.12, 1],
        onUpdate: (v) => {
          el.style.transform = `translateX(${v}px)`;
          const idx = Math.floor((-v + w / 2) / ITEM_W);
          if (idx !== lastIdx) {
            lastIdx = idx;
            sfx.tick();
          }
        },
      });
      setBalance(res.balance);
      setShow(true);
      if (res.multiplier >= 10) showBigWin(res.payout, res.multiplier, `${tier} case`);
      else if (res.multiplier >= 1) {
        sfx.win();
        fx.coins(innerWidth * 0.4, innerHeight * 0.45, 24, 1);
        useScene.getState().flash(RAR_COL[res.item.rarity]);
      } else sfx.lose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  };

  const tw = items.reduce((s, i) => s + i.w, 0);
  return (
    <GameShell
      id="cases"
      info={<p>Choose a case tier and open it for your stake. The reel spins through possible drops and stops on yours — rarer drops pay bigger multipliers. Odds for every tier are listed below the reel.</p>}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} disabled={busy} />
          <div>
            <Label index="02">Case</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['bronze', 'silver', 'gold', 'diamond'] as Tier[]).map((t) => (
                <button key={t} disabled={busy} onClick={() => { sfx.click(); setTier(t); }} className={cn('group relative overflow-hidden rounded-[3px] border p-3 text-left transition', tier === t ? 'border-paper' : 'border-paper/10 hover:border-paper/30')}>
                  <motion.div className="absolute -right-3 -top-3 h-14 w-14 rotate-12 border-2" style={{ borderColor: TIER_COL[t] }} animate={tier === t ? { rotate: [12, 22, 12] } : {}} transition={{ duration: 2, repeat: Infinity }} />
                  <div className="display text-3xl capitalize" style={{ color: TIER_COL[t] }}>{t}</div>
                  <div className="label mt-1 text-paper/40">max {table?.[t]?.at(-1)?.m ?? '—'}×</div>
                </button>
              ))}
            </div>
          </div>
          <Button size="xl" className="w-full" onClick={open} loading={busy} label={`Open ${tier}`} data-cursor="OPEN" />
        </>
      }
    >
      <div className="relative flex h-full min-h-[520px] flex-col justify-center gap-6 py-8">
        <div ref={wrap} className="relative overflow-hidden border-y border-paper/10 bg-ink-0/60 py-5">
          <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-[2px] -translate-x-1/2 bg-acid shadow-[0_0_16px_#d4ff3a]" />
          <div className="pointer-events-none absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-8 border-t-[12px] border-x-transparent border-t-acid" />
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-ink-1 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-ink-1 to-transparent" />
          <div ref={track} className="flex gap-2 pl-2 will-change-transform">
            {strip.map((it, i) => (
              <ItemCard key={i} it={it} glow={!busy && !!r && i === WIN_AT && show} />
            ))}
          </div>
        </div>
        <div className="mx-4 grid grid-cols-2 gap-px bg-paper/10 sm:grid-cols-4">
          {items.map((it) => (
            <div key={it.rarity + it.m} className="flex items-center justify-between bg-ink-1 px-3 py-2">
              <span className="label" style={{ color: RAR_COL[it.rarity] }}>{it.rarity}</span>
              <span className="num text-[12px]">{it.m}× · {((it.w / tw) * 100).toFixed(it.w / tw < 0.01 ? 2 : 1)}%</span>
            </div>
          ))}
        </div>
        <ResultBand show={show && !!r} tone={r && r.multiplier >= 1 ? 'win' : 'lose'} title={r ? `${r.item.rarity} · ${r.multiplier}×` : ''} sub={r ? `paid ${fmt(r.payout)}` : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
