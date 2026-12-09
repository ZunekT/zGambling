import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion, useMotionValue } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import { useNow } from '@/lib/live';
import { claim, claimable, useRewards, type Achievement, type Mission, type RewardsSummary } from '@/lib/rewards';
import { api } from '@/lib/api';
import { pct } from '@/lib/vip';
import { cn, fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { RankEmblem } from '@/components/vip/RankEmblem';
import { StretchText } from '@/components/home/StretchText';
import { SectionHead } from '@/components/ui/SectionHead';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icons';
import { Footer } from '@/components/layout/Footer';

const left = (ms: number) => {
  if (ms <= 0) return 'ready';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return d ? `${d}d ${String(h).padStart(2, '0')}h` : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

function burst(el: Element | null, color = '#d4ff3a') {
  sfx.coin();
  fx.coinsFrom(el, 36, 1.1);
  useScene.getState().flash(color);
}

function Card({ index, title, children, className, accent, id }: { index: string; title: string; children: React.ReactNode; className?: string; accent?: string; id?: string }) {
  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className={cn('relative flex flex-col overflow-hidden rounded-[4px] border border-paper/12 bg-ink-1/90 p-5', className)}
    >
      {accent && <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl" style={{ background: accent, opacity: 0.14 }} />}
      <div className="label relative flex justify-between text-paper/45">
        <span>{title}</span>
        <span>{index}</span>
      </div>
      <div className="relative mt-3 flex flex-1 flex-col">{children}</div>
    </motion.div>
  );
}

function ClaimButton({ ready, label, onClaim, disabledLabel }: { ready: boolean; label: string; onClaim: (el: HTMLButtonElement) => Promise<void>; disabledLabel?: string }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <Button
      ref={ref}
      size="lg"
      className="mt-auto w-full"
      variant={ready ? 'acid' : 'line'}
      disabled={!ready || busy}
      loading={busy}
      label={ready ? label : disabledLabel ?? label}
      onClick={async () => {
        setBusy(true);
        try {
          await onClaim(ref.current!);
        } catch {
          /* toast already shown */
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

function Reload({ d, kind, title, index, now }: { d: RewardsSummary; kind: 'weekly' | 'monthly' | 'cashback'; title: string; index: string; now: number }) {
  const r = d.reloads[kind];
  const wait = r.nextAt - now;
  const ready = r.eligible && wait <= 0 && r.amount >= 1;
  const base = kind === 'cashback' ? 'net loss, last 7 days' : kind === 'weekly' ? 'wagered, last 7 days' : 'wagered, last 30 days';
  return (
    <Card index={index} title={title} accent="#7fd6ff">
      <div className="display text-6xl">{r.eligible ? fmt(r.amount) : '—'}</div>
      <div className="label mt-1 text-paper/45">{r.eligible ? `${pct(r.rate, 2)} of ${fmt(r.base, 0)} ${base}` : 'unlocks at a higher rank'}</div>
      <div className="mt-5" />
      <ClaimButton
        ready={ready}
        label={`Claim ${fmt(r.amount)}`}
        disabledLabel={!r.eligible ? 'Locked' : wait > 0 ? `Next in ${left(wait)}` : kind === 'cashback' ? 'No losses to refund' : 'Play a little more'}
        onClaim={async (el) => {
          const res = await claim<{ amount: number }>(`/rewards/reload/${kind}`);
          burst(el, '#7fd6ff');
          toast.success(`${title}: +${fmt(res.amount)} coins`, { className: 'zg-toast' });
        }}
      />
    </Card>
  );
}

function Wheel({ d, now }: { d: RewardsSummary; now: number }) {
  const segs = d.reloads.wheel.segments;
  const rot = useMotionValue(0);
  const [won, setWon] = useState<number | null>(null);
  const wait = d.reloads.wheel.nextAt - now;
  const N = segs.length;
  const SEG = 360 / N;
  const COLORS = ['#1a1a1f', '#24242b'];
  return (
    <Card index="06" title="Daily wheel" accent="#e6c27a" className="md:row-span-2">
      <div className="relative mx-auto aspect-square w-full max-w-[320px]">
        <div className="absolute left-1/2 top-[-6px] z-10 -translate-x-1/2">
          <svg width="26" height="34" viewBox="0 0 26 34"><path d="M13 34L1 6a12 12 0 1 1 24 0z" fill="#d4ff3a" stroke="#08080a" strokeWidth="2" /></svg>
        </div>
        <motion.svg viewBox="-110 -110 220 220" className="h-full w-full" style={{ rotate: rot }}>
          <circle r="106" fill="#0d0d10" stroke="#e6c27a" strokeOpacity=".5" strokeWidth="3" />
          {segs.map((v, i) => {
            const a0 = ((i - 0.5) * SEG - 90) * (Math.PI / 180);
            const a1 = ((i + 0.5) * SEG - 90) * (Math.PI / 180);
            const p = (a: number, r: number) => `${Math.cos(a) * r},${Math.sin(a) * r}`;
            const top = i >= N - 2;
            return (
              <g key={i}>
                <path d={`M0 0 L${p(a0, 100)} A100,100 0 0 1 ${p(a1, 100)} Z`} fill={top ? (i === N - 1 ? '#d4ff3a' : '#e6c27a') : COLORS[i % 2]} stroke="#08080a" />
                <text transform={`rotate(${i * SEG}) translate(0 -70) rotate(-90)`} textAnchor="middle" dominantBaseline="central" fontSize={v >= 10000 ? 10 : 12} fontWeight="800" fill={top ? '#08080a' : '#ece8df'} fontFamily="Martian Mono Variable">
                  {v >= 1000 ? `${Math.round(v / 100) / 10}k` : v}
                </text>
              </g>
            );
          })}
          <circle r="22" fill="#141417" stroke="#e6c27a" strokeOpacity=".5" />
          <text textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="900" fill="#e6c27a" fontFamily="Archivo Variable">×{d.reloads.wheel.mult}</text>
        </motion.svg>
      </div>
      <div className="label mt-3 text-center text-paper/45">{won !== null ? <span className="text-acid">+{fmt(won, 0)} coins</span> : `Prizes ×${d.reloads.wheel.mult} at your rank`}</div>
      <div className="mt-4" />
      <ClaimButton
        ready={wait <= 0 && d.reloads.enabled}
        label="Spin the wheel"
        disabledLabel={`Next spin in ${left(wait)}`}
        onClaim={async (el) => {
          const r = await api<{ index: number; amount: number; user: never }>('/rewards/wheel', { body: {} });
          const cur = rot.get();
          const base = cur - (((cur % 360) + 360) % 360);
          let last = -1;
          await animate(rot, base - 360 * 6 - r.index * SEG, {
            duration: 4.2,
            ease: [0.12, 0.6, 0.12, 1],
            onUpdate: (v) => {
              const k = Math.floor(v / SEG);
              if (k !== last) {
                last = k;
                sfx.tick();
              }
            },
          });
          setWon(r.amount);
          if (r.user) useStore.getState().setUser(r.user);
          useRewards.getState().load();
          burst(el, '#e6c27a');
          toast.success(`Daily wheel: +${fmt(r.amount, 0)} coins`, { className: 'zg-toast' });
        }}
      />
    </Card>
  );
}

function Missions({ missions, now }: { missions: Mission[]; now: number }) {
  const reset = Date.parse(new Date(now).toISOString().slice(0, 10) + 'T00:00:00Z') + 86_400_000;
  return (
    <Card index="07" title="Daily missions" accent="#d4ff3a" className="md:col-span-2">
      <div className="label -mt-1 mb-3 text-paper/40">New missions in {left(reset - now)}</div>
      <div className="space-y-3" id="missions">
        {missions.map((m) => {
          const p = Math.min(1, m.progress / m.target);
          return (
            <div key={m.slot} className={cn('rounded-[3px] border p-3', m.claimed ? 'border-paper/10 opacity-50' : m.done ? 'border-acid bg-acid/[.06]' : 'border-paper/12')}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-semibold">{m.title}</div>
                  <div className="label mt-0.5 text-paper/45">{fmt(m.progress, m.key === 'wager' || m.key === 'payout' ? 2 : 0)} / {fmt(m.target, m.key === 'wager' || m.key === 'payout' ? 0 : 0)}</div>
                </div>
                {m.claimed ? (
                  <span className="label text-paper/50">Claimed</span>
                ) : m.done ? (
                  <Button
                    size="sm"
                    label={`Claim ${m.reward}`}
                    onClick={async (e) => {
                      const el = e.currentTarget;
                      await claim(`/rewards/missions/${m.slot}/claim`);
                      burst(el);
                      toast.success(`Mission complete: +${m.reward} coins`, { className: 'zg-toast' });
                    }}
                  />
                ) : (
                  <span className="num shrink-0 text-gold">+{m.reward}</span>
                )}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper/10">
                <motion.div className={cn('h-full', m.done ? 'bg-acid' : 'bg-paper/60')} initial={{ width: 0 }} animate={{ width: `${p * 100}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
              </div>
            </div>
          );
        })}
        {!missions.length && <p className="label text-paper/40">Missions are switched off right now.</p>}
      </div>
    </Card>
  );
}

function Promo() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Card index="08" title="Promo code" accent="#ff4d2d">
      <p className="serif text-lg leading-snug text-paper/60">Codes drop in the chat, on the announcement bar and from the house. Each works once per player.</p>
      <form
        className="mt-auto flex gap-2 pt-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!code.trim()) return;
          setBusy(true);
          try {
            const r = await claim<{ amount: number }>('/promo/redeem', { code });
            burst(e.currentTarget, '#ff4d2d');
            toast.success(`Code accepted: +${fmt(r.amount)} coins`, { className: 'zg-toast' });
            setCode('');
          } catch {
            /* toast */
          } finally {
            setBusy(false);
          }
        }}
      >
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ENTER CODE" className="num h-12 min-w-0 flex-1 rounded-[3px] border border-paper/15 bg-ink-0/70 px-3 tracking-[.2em] outline-none focus:border-acid" />
        <Button size="md" className="h-12" loading={busy} label="Redeem" type="submit" />
      </form>
    </Card>
  );
}

function Referral({ d }: { d: NonNullable<RewardsSummary['referral']> }) {
  const link = `${location.origin}/?ref=${d.code}`;
  return (
    <Card index="09" title="Bring a friend" accent="#b9d6ff">
      <p className="serif text-lg leading-snug text-paper/60">Friends who join with your link get {d.bonus} bonus coins. You earn a quarter of the house edge on every bet they place — forever.</p>
      <button
        onClick={() => {
          navigator.clipboard?.writeText(link);
          sfx.click();
          toast('Link copied', { className: 'zg-toast' });
        }}
        className="mt-4 flex items-center justify-between gap-3 rounded-[3px] border border-paper/15 bg-ink-0/70 px-3 py-2.5 text-left transition hover:border-acid"
      >
        <span className="num truncate text-[13px] text-paper/80">{link.replace(/^https?:\/\//, '')}</span>
        <Icon.copy size={16} className="shrink-0 text-paper/50" />
      </button>
      <div className="my-4 grid grid-cols-3 gap-px bg-paper/10 text-center">
        {[['Friends', String(d.count)], ['Waiting', fmt(d.available)], ['Earned', fmt(d.total)]].map(([k, v]) => (
          <div key={k} className="bg-ink-1 py-2">
            <div className="label text-paper/40">{k}</div>
            <div className="num text-lg">{v}</div>
          </div>
        ))}
      </div>
      <ClaimButton
        ready={d.available >= 0.01}
        label={`Claim ${fmt(d.available)}`}
        disabledLabel="Nothing to claim yet"
        onClaim={async (el) => {
          const r = await claim<{ amount: number }>('/rewards/referral/claim');
          burst(el, '#b9d6ff');
          toast.success(`Referral earnings: +${fmt(r.amount)}`, { className: 'zg-toast' });
        }}
      />
    </Card>
  );
}

const TIER_COLOR = { common: '#ece8df', rare: '#7fd6ff', epic: '#b69cff', legendary: '#e6c27a' } as const;

function Badge({ a }: { a: Achievement }) {
  const got = !!a.unlockedAt;
  const c = TIER_COLOR[a.tier];
  return (
    <div className={cn('group relative flex gap-3 overflow-hidden rounded-[3px] border p-3 transition-colors', got ? 'border-paper/15 bg-ink-1' : 'border-paper/[.07] bg-ink-0/60')}>
      <div className="relative grid h-14 w-14 shrink-0 place-items-center">
        <svg viewBox="0 0 56 56" className="absolute inset-0">
          <path d="M28 3l6 8 10-1 1 10 8 6-6 8 2 10-10 2-5 8-8-4-8 4-5-8-10-2 2-10-6-8 8-6 1-10 10 1z" fill={got ? c : 'none'} fillOpacity={got ? 0.18 : 0} stroke={got ? c : 'rgba(236,232,223,.15)'} strokeWidth="1.5" />
        </svg>
        {got ? <Icon.starFill size={20} style={{ color: c }} /> : <span className="text-paper/25"><Icon.star size={18} /></span>}
        {got && a.tier !== 'common' && <motion.div className="absolute inset-0 rounded-full" style={{ boxShadow: `0 0 24px ${c}` }} animate={{ opacity: [0.2, 0.6, 0.2] }} transition={{ duration: 2.4, repeat: Infinity }} />}
      </div>
      <div className="min-w-0">
        <div className={cn('truncate text-[14px] font-semibold', !got && 'text-paper/50')}>{a.name}</div>
        <div className="text-[12px] leading-snug text-paper/45">{a.desc}</div>
        <div className="label mt-1 flex gap-2 text-[9px]">
          <span style={{ color: c }}>{a.tier}</span>
          {a.reward > 0 && <span className="text-gold">+{a.reward}</span>}
          <span className="text-paper/30">{got ? new Date(a.unlockedAt!).toLocaleDateString() : `${(a.share * 100).toFixed(a.share < 0.1 ? 1 : 0)}% have it`}</span>
        </div>
      </div>
    </div>
  );
}

function Limits() {
  const [l, setL] = useState<{ dailyWager: number; dailyLoss: number; excludedUntil: number; today: { wagered: number; net: number; bets: number } } | null>(null);
  const [w, setW] = useState('');
  const [lo, setLo] = useState('');
  useEffect(() => {
    api('/me/limits', { silent: true }).then((r) => {
      setL(r);
      setW(r.dailyWager ? String(r.dailyWager) : '');
      setLo(r.dailyLoss ? String(r.dailyLoss) : '');
    }).catch(() => {});
  }, []);
  if (!l) return null;
  const excluded = l.excludedUntil > Date.now();
  const save = async (body: Record<string, number>) => {
    const r = await api('/me/limits', { method: 'PUT', body });
    setL(r);
    toast('Limits saved', { className: 'zg-toast' });
  };
  const input = 'num h-11 w-full rounded-[3px] border border-paper/15 bg-ink-0/70 px-3 outline-none focus:border-acid';
  return (
    <Card id="limits" index="10" title="Play limits" className="md:col-span-2 xl:col-span-3">
      <p className="serif text-lg leading-snug text-paper/60">Play money or not, a session can run away from you. Set a daily ceiling and the house will stop taking your bets once you hit it.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[3px] bg-paper/[.04] p-3">
          <div className="label text-paper/40">Today</div>
          <div className="num mt-1 text-lg">{fmt(l.today.wagered)} wagered</div>
          <div className={cn('num text-sm', l.today.net >= 0 ? 'text-acid' : 'text-ember')}>{l.today.net >= 0 ? '+' : ''}{fmt(l.today.net)} net · {l.today.bets} bets</div>
        </div>
        <label className="block">
          <span className="label text-paper/40">Daily wager limit</span>
          <input className={input} inputMode="decimal" placeholder="no limit" value={w} disabled={excluded} onChange={(e) => setW(e.target.value)} />
        </label>
        <label className="block">
          <span className="label text-paper/40">Daily loss limit</span>
          <input className={input} inputMode="decimal" placeholder="no limit" value={lo} disabled={excluded} onChange={(e) => setLo(e.target.value)} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="md" disabled={excluded} label="Save limits" onClick={() => save({ dailyWager: Number(w) || 0, dailyLoss: Number(lo) || 0 })} />
        {excluded ? (
          <span className="label self-center text-ember">Self-excluded until {new Date(l.excludedUntil).toLocaleString()}</span>
        ) : (
          [1, 7, 30].map((days) => (
            <Button key={days} size="md" variant="line" label={`Take ${days} day${days > 1 ? 's' : ''} off`} onClick={() => confirm(`Block all betting on this account for ${days} day(s)? This cannot be undone early.`) && save({ excludeDays: days })} />
          ))
        )}
      </div>
    </Card>
  );
}

export default function Rewards() {
  const user = useStore((s) => s.user);
  const openAuth = useStore((s) => s.openAuth);
  const { data: d, load } = useRewards();
  const [ach, setAch] = useState<Achievement[]>([]);
  const now = useNow(1000);
  useEffect(() => {
    if (!user) return;
    load();
    api<Achievement[]>('/achievements', { silent: true }).then(setAch).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  if (!user)
    return (
      <div className="grid min-h-[70vh] place-items-center px-4 text-center">
        <div>
          <div className="display text-[clamp(4rem,10vw,8rem)] leading-none">Rewards</div>
          <p className="serif mt-3 text-2xl text-paper/60">Rakeback, reloads, a daily wheel and missions — for members.</p>
          <Button className="mt-6" size="lg" label="Join · +1,000 coins" onClick={() => openAuth('register')} />
        </div>
      </div>
    );
  const color = user.rank?.color ?? '#8d8f96';
  const ready = claimable(d);
  return (
    <div>
      <section className="mx-auto max-w-[1680px] px-4 pt-8 md:px-8">
        <div className="label flex justify-between text-paper/40">
          <span>(04) Rewards</span>
          <span>{ready ? `${ready} ready to claim` : 'everything claimed — keep playing'}</span>
        </div>
        <div className="mt-6 grid items-end gap-6 lg:grid-cols-12">
          <h1 className="text-[clamp(4.5rem,13vw,12rem)] leading-[0.82] lg:col-span-8">
            <StretchText text="Pay" delay={0.2} />
            <span className="serif px-3 text-[0.72em] text-acid">yourself</span>
            <br />
            <StretchText text="back." delay={0.45} />
          </h1>
          <Link to="/vip" className="group flex items-center gap-4 rounded-[4px] border border-paper/12 bg-ink-1/80 p-4 transition-colors hover:border-acid/60 lg:col-span-4">
            <RankEmblem rank={user.rank?.key ?? 'unranked'} color={color} size={72} glow shine />
            <div className="min-w-0 flex-1">
              <div className="label text-paper/40">Your rank</div>
              <div className="display text-4xl" style={{ color }}>{user.rank?.name ?? 'Unranked'}</div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper/10">
                <div className="h-full" style={{ width: `${(user.rank?.progress ?? 0) * 100}%`, background: color }} />
              </div>
              <div className="label mt-1 text-paper/40">{user.rank?.next ? `${fmt(Math.max(0, user.rank.next.min - user.totalWagered), 0)} to ${user.rank.next.name}` : 'Top rank'}</div>
            </div>
            <Icon.arrow size={18} className="text-paper/40 transition-transform group-hover:translate-x-1 group-hover:text-acid" />
          </Link>
        </div>
      </section>

      {!d ? (
        <p className="label py-24 text-center text-paper/35">Loading your rewards…</p>
      ) : (
        <section className="mx-auto mt-10 grid max-w-[1680px] gap-3 px-4 md:grid-cols-2 md:px-8 xl:grid-cols-4">
          <Card index="01" title="Rakeback" accent="#d4ff3a" className="xl:col-span-2">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="num text-6xl font-semibold text-acid md:text-7xl"><NumberFlow value={d.rakeback.available} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} /></div>
                <div className="label mt-1 text-paper/45">{pct(d.rakeback.rate, 1)} of the house edge on every bet · {fmt(d.rakeback.claimed)} claimed so far</div>
              </div>
              <div className="w-full sm:w-64">
                <ClaimButton
                  ready={d.rakeback.available >= 0.01 && d.rakeback.enabled}
                  label={`Claim ${fmt(d.rakeback.available)}`}
                  disabledLabel={d.rakeback.enabled ? 'Accruing…' : 'Switched off'}
                  onClaim={async (el) => {
                    const r = await claim<{ amount: number }>('/rewards/rakeback');
                    burst(el);
                    toast.success(`Rakeback: +${fmt(r.amount)} coins`, { className: 'zg-toast' });
                  }}
                />
              </div>
            </div>
          </Card>
          <Card index="02" title="Rank-up rewards" accent={color}>
            <div className="display text-6xl" style={{ color: d.rankRewards.available ? color : undefined }}>{fmt(d.rankRewards.available, 0)}</div>
            <div className="label mt-1 text-paper/45">{d.rankRewards.pending.length ? d.rankRewards.pending.map((p) => p.name).join(' · ') : 'nothing waiting — reach the next rank'}</div>
            <div className="mt-5" />
            <ClaimButton
              ready={d.rankRewards.available > 0}
              label={`Claim ${fmt(d.rankRewards.available, 0)}`}
              disabledLabel="Next drop at the next rank"
              onClaim={async (el) => {
                const r = await claim<{ amount: number }>('/rewards/rank');
                burst(el, color);
                toast.success(`Rank rewards: +${fmt(r.amount, 0)} coins`, { className: 'zg-toast' });
              }}
            />
          </Card>
          <Card index="03" title="Daily bonus" accent="#e6c27a">
            <div className="display text-6xl">{fmt(d.reloads.daily.amount, 0)}</div>
            <div className="label mt-1 text-paper/45">×{d.reloads.daily.mult} at your rank · every 24 hours</div>
            <div className="mt-5" />
            <ClaimButton
              ready={now >= d.reloads.daily.nextAt}
              label={`Claim ${fmt(d.reloads.daily.amount, 0)}`}
              disabledLabel={`Next in ${left(d.reloads.daily.nextAt - now)}`}
              onClaim={async (el) => {
                const r = await claim<{ amount: number }>('/bonus/daily');
                burst(el, '#e6c27a');
                toast.success(`Daily bonus: +${fmt(r.amount, 0)} coins`, { className: 'zg-toast' });
              }}
            />
          </Card>
          <Reload d={d} kind="weekly" title="Weekly bonus" index="04" now={now} />
          <Reload d={d} kind="monthly" title="Monthly bonus" index="05" now={now} />
          <Wheel d={d} now={now} />
          <Reload d={d} kind="cashback" title="Weekly cashback" index="05b" now={now} />
          <Missions missions={d.missions} now={now} />
          <Promo />
          {d.referral && <Referral d={d.referral} />}
          <Limits />
        </section>
      )}

      <section className="mx-auto mt-24 max-w-[1680px] px-4 md:px-8" id="achievements">
        <SectionHead index="11" title="Achievements" aside={`${ach.filter((a) => a.unlockedAt).length} of ${ach.length} unlocked. Some pay coins, all of them show on your public profile.`} />
        <div className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {[...ach].sort((a, b) => Number(!!b.unlockedAt) - Number(!!a.unlockedAt)).map((a) => <Badge key={a.key} a={a} />)}
        </div>
      </section>
      <Footer />
    </div>
  );
}
