import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '@/lib/api';
import { gameLabel } from '@/lib/games';
import { useNow } from '@/lib/live';
import { useStore } from '@/lib/store';
import { useRanks } from '@/lib/vip';
import { cn, fmt, fmtMult } from '@/lib/utils';
import { GameIcon, Icon } from '@/components/ui/Icons';
import { CoinIcon } from '@/components/ui/Coins';
import { StretchText } from '@/components/home/StretchText';
import { RankEmblem } from '@/components/vip/RankEmblem';
import { openProfile } from '@/components/vip/ProfileModal';
import { ObjectView } from '@/three/ObjectView';
import type { ModelKind } from '@/three/registry';

type Hit = { username: string; game: string; multiplier: number; payout: number; amount: number; time: number; rank: string };
type Board = {
  rich: { username: string; balance: number; rank: string }[];
  whales: { username: string; wagered: number; bets: number; rank: string }[];
  wins: Hit[];
  lucky: Hit[];
  stats: { bets: number; wagered: number; best: number; users: number };
};
type Race = {
  enabled: boolean;
  day: string;
  endsAt: number;
  prize: number;
  split: number[];
  standings: { position: number; username: string; wagered: number; prize: number; rank: string }[];
  me: { wagered: number; position: number | null } | null;
  previous: { day: string; prize: number; results: { position: number; username: string; wagered: number; prize: number }[] } | null;
};

const PODIUM: { idx: number; h: string; model: ModelKind; label: string }[] = [
  { idx: 1, h: 'h-[300px]', model: 'chips', label: 'Silver' },
  { idx: 0, h: 'h-[380px]', model: 'z', label: 'Gold' },
  { idx: 2, h: 'h-[250px]', model: 'coinflip', label: 'Bronze' },
];
const MEDAL = ['#e6c27a', '#cfd6e0', '#d08a5c'];

function useRankColor() {
  const ranks = useRanks();
  return (k: string) => ranks?.find((r) => r.key === k)?.color ?? '#ece8df';
}

function Name({ name, rank, className }: { name: string; rank?: string; className?: string }) {
  const color = useRankColor();
  return (
    <button onClick={() => openProfile(name)} className={cn('flex min-w-0 items-center gap-2 text-left hover:underline', className)}>
      {rank && <RankEmblem rank={rank} color={color(rank)} size={20} />}
      <span className="truncate">{name}</span>
    </button>
  );
}

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, '0'));
}

function DailyRace() {
  const [race, setRace] = useState<Race | null>(null);
  const user = useStore((s) => s.user);
  const now = useNow(1000);
  const color = useRankColor();
  useEffect(() => {
    let alive = true;
    const load = () => api<Race>('/race', { silent: true }).then((r) => alive && setRace(r)).catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [user?.id]);
  if (!race || !race.enabled) return null;
  const [h, m, s] = clock(race.endsAt - now);
  const top = race.standings[0]?.wagered ?? 0;
  const slots = Array.from({ length: race.split.length }, (_, i) => race.standings[i] ?? null);
  return (
    <section className="mt-12">
      <div className="relative overflow-hidden rounded-[4px] border border-paper/12 bg-ink-1/90">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-acid/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-10 h-72 w-72 rounded-full bg-[#7fd6ff]/10 blur-3xl" />
        <div className="relative grid gap-8 p-5 md:p-8 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.4fr)]">
          <div>
            <div className="label flex items-center gap-2 text-acid"><Icon.flame size={14} /> Daily race · {race.day}</div>
            <h2 className="display mt-3 text-[clamp(3rem,6vw,5.5rem)] leading-[0.85]">
              {race.prize.toLocaleString('en-US')}
              <span className="serif ml-3 text-[0.45em] italic text-paper/50">coins up for grabs</span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-paper/55">
              Every coin you wager today counts. At midnight UTC the top {race.split.length} split the pool and the race starts over. No sign-up — you are in with your first bet.
            </p>
            <div className="mt-6 flex items-end gap-2">
              {[h, m, s].map((v, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="grid h-16 w-16 place-items-center rounded-[3px] border border-paper/15 bg-ink-0 md:h-20 md:w-20">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={v} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} className="num text-2xl font-semibold md:text-3xl">
                        {v}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                  {i < 2 && <span className="num pb-5 text-paper/30">:</span>}
                </div>
              ))}
              <span className="label mb-1 ml-2 text-paper/40">left</span>
            </div>
            <div className="mt-6 flex flex-wrap gap-1.5">
              {race.split.map((p, i) => (
                <span key={i} className={cn('num rounded-[2px] border px-2 py-1 text-[11px]', i < 3 ? 'border-transparent text-ink-0' : 'border-paper/12 text-paper/55')} style={i < 3 ? { background: MEDAL[i] } : undefined}>
                  #{i + 1} {p.toLocaleString('en-US')}
                </span>
              ))}
            </div>
            {user && race.me && (
              <div className="mt-6 rounded-[3px] border border-acid/30 bg-acid/[0.06] p-4">
                <div className="label flex justify-between text-acid">
                  <span>Your race</span>
                  <span>{race.me.position ? `#${race.me.position}` : 'not started'}</span>
                </div>
                <div className="num mt-1 text-2xl font-semibold">{fmt(race.me.wagered)} <span className="text-sm text-paper/40">wagered today</span></div>
                {race.me.position && race.me.position > race.split.length && race.standings.length >= race.split.length && (
                  <p className="label mt-1 text-paper/45">
                    {fmt(Math.max(0, race.standings[race.split.length - 1].wagered - race.me.wagered + 0.01))} more to break into the paid places
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="label grid grid-cols-[44px_minmax(0,1fr)_110px_90px] gap-2 border-b border-paper/10 pb-2 text-paper/35">
              <span>Pos</span><span>Player</span><span className="text-right">Wagered</span><span className="text-right">Prize</span>
            </div>
            {slots.map((r, i) => {
              const mine = r && user?.username === r.username;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.04 }}
                  className={cn('relative grid grid-cols-[44px_minmax(0,1fr)_110px_90px] items-center gap-2 border-b border-paper/[.06] py-2.5 text-sm', mine && 'bg-acid/[.07]')}
                >
                  {r && top > 0 && <div className="absolute inset-y-1 left-0 -z-0 rounded-[2px] bg-paper/[.035]" style={{ width: `${(r.wagered / top) * 100}%` }} />}
                  <span className="num relative grid h-7 w-7 place-items-center rounded-[2px] text-[11px] font-bold" style={i < 3 ? { background: MEDAL[i], color: '#08080a' } : { color: 'rgba(236,232,223,.45)' }}>
                    {i + 1}
                  </span>
                  {r ? <Name name={r.username} rank={r.rank} className="relative font-medium" /> : <span className="relative text-paper/25">open seat</span>}
                  <span className="num relative text-right text-paper/70">{r ? fmt(r.wagered) : '—'}</span>
                  <span className="num relative text-right font-semibold" style={{ color: i < 3 ? MEDAL[i] : r ? color(r.rank) : undefined }}>
                    +{race.split[i].toLocaleString('en-US')}
                  </span>
                </motion.div>
              );
            })}
            {race.previous && (
              <div className="mt-5">
                <div className="label text-paper/35">Last race · {race.previous.day}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {race.previous.results.slice(0, 3).map((r, i) => (
                    <button key={r.username} onClick={() => openProfile(r.username)} className="flex items-center gap-2 rounded-[2px] border border-paper/12 px-2.5 py-1.5 text-[12px] transition hover:border-paper/40">
                      <span className="num font-bold" style={{ color: MEDAL[i] }}>#{i + 1}</span>
                      <span className="font-medium">{r.username}</span>
                      <span className="num text-paper/45">+{fmt(r.prize)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="panel overflow-hidden rounded-[4px]">
      <div className="label flex justify-between border-b border-paper/10 px-4 py-3 text-paper/60">
        <span>{title}</span>
        {sub && <span className="text-paper/30">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

export default function Leaderboard() {
  const [b, setB] = useState<Board | null>(null);
  const [hover, setHover] = useState(-1);
  useEffect(() => {
    api<Board>('/leaderboard').then(setB);
  }, []);
  return (
    <div className="mx-auto max-w-[1500px] px-3 pt-6 md:px-8">
      <div className="label flex justify-between border-b border-paper/10 pb-3 text-paper/40">
        <span>(R) Ranking</span>
        <span>updated live</span>
      </div>
      <h1 className="mt-6 text-[clamp(4.5rem,14vw,13rem)] leading-none">
        <StretchText text="The board." delay={0.25} />
      </h1>
      {b && (
        <div className="label mt-4 flex flex-wrap gap-x-8 gap-y-2 text-paper/45">
          <span><span className="num text-paper">{b.stats.users.toLocaleString('en-US')}</span> players</span>
          <span><span className="num text-paper">{b.stats.bets.toLocaleString('en-US')}</span> bets</span>
          <span><span className="num text-paper">{fmt(b.stats.wagered)}</span> wagered</span>
          <span>best hit <span className="num text-acid">{fmtMult(b.stats.best)}</span></span>
        </div>
      )}

      <DailyRace />

      <div className="label mt-16 border-b border-paper/10 pb-3 text-paper/40">Richest right now</div>
      <div className="mt-4 grid grid-cols-3 items-end gap-2 md:gap-4">
        {PODIUM.map(({ idx, h, model, label }, k) => {
          const p = b?.rich[idx];
          return (
            <motion.div key={idx} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + k * 0.12, duration: 0.9, ease: [0.16, 1, 0.3, 1] }} onMouseEnter={() => setHover(idx)} onMouseLeave={() => setHover(-1)}>
              <div className="relative h-40 md:h-56">
                <ObjectView kind={model} active={hover === idx} className="absolute inset-0" distance={idx === 0 ? 4.6 : 5.4} />
              </div>
              <div className={cn('relative flex flex-col justify-between border border-paper/12 p-3 md:p-5', h, idx === 0 ? 'bg-acid text-ink-0' : 'bg-ink-1/90')}>
                <div className="label flex justify-between opacity-60"><span>({label})</span><span>#{idx + 1}</span></div>
                <div>
                  <div className={cn('display text-[clamp(5rem,12vw,11rem)] leading-[0.8]', idx === 0 ? 'text-ink-0' : 'text-outline')}>{idx + 1}</div>
                  {p ? (
                    <button onClick={() => openProfile(p.username)} className="mt-3 block max-w-full truncate text-left text-lg font-semibold hover:underline md:text-2xl">{p.username}</button>
                  ) : (
                    <div className="mt-3 text-lg font-semibold md:text-2xl">—</div>
                  )}
                  <div className="num mt-1 flex items-center gap-1.5 text-sm">{p ? fmt(p.balance) : '0.00'} <CoinIcon /></div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Panel title="Richest players" sub="balance">
          {b?.rich.map((r, i) => (
            <motion.div key={r.username} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.04 }} className="flex items-center gap-4 border-b border-paper/[.05] px-4 py-3 transition-colors hover:bg-paper/[.04]">
              <span className="num w-8 text-[11px] opacity-40">{String(i + 1).padStart(2, '0')}</span>
              <Name name={r.username} rank={r.rank} className="flex-1 font-medium" />
              <span className="num flex items-center gap-1.5 font-semibold">{fmt(r.balance)} <CoinIcon /></span>
            </motion.div>
          ))}
        </Panel>
        <Panel title="High rollers" sub="all-time wager">
          {b?.whales.map((r, i) => (
            <motion.div key={r.username} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.04 }} className="flex items-center gap-4 border-b border-paper/[.05] px-4 py-3 transition-colors hover:bg-paper/[.04]">
              <span className="num w-8 text-[11px] opacity-40">{String(i + 1).padStart(2, '0')}</span>
              <Name name={r.username} rank={r.rank} className="flex-1 font-medium" />
              <span className="label hidden text-paper/35 sm:block">{r.bets.toLocaleString('en-US')} bets</span>
              <span className="num w-28 text-right font-semibold">{fmt(r.wagered)}</span>
            </motion.div>
          ))}
          {!b?.whales.length && <p className="label py-12 text-center text-paper/30">Nobody has wagered yet.</p>}
        </Panel>
        <Panel title="Biggest hits" sub="payout">
          {b?.wins.map((w, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.04 }} className="flex items-center gap-4 border-b border-paper/[.05] px-4 py-3">
              <GameIcon id={w.game} size={16} className="shrink-0 text-paper/50" />
              <div className="min-w-0 flex-1">
                <Name name={w.username} rank={w.rank} className="font-medium" />
                <div className="label truncate text-paper/35">{gameLabel(w.game)} · {fmtMult(w.multiplier)}</div>
              </div>
              <span className="num font-semibold text-acid">+{fmt(w.payout)}</span>
            </motion.div>
          ))}
          {!b?.wins.length && <p className="label py-12 text-center text-paper/30">No hits yet.</p>}
        </Panel>
        <Panel title="Luckiest hits" sub="multiplier">
          {b?.lucky.map((w, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.04 }} className="flex items-center gap-4 border-b border-paper/[.05] px-4 py-3">
              <GameIcon id={w.game} size={16} className="shrink-0 text-paper/50" />
              <div className="min-w-0 flex-1">
                <Name name={w.username} rank={w.rank} className="font-medium" />
                <div className="label truncate text-paper/35">{gameLabel(w.game)} · {fmt(w.amount)} → {fmt(w.payout)}</div>
              </div>
              <span className="num font-semibold text-gold">{fmtMult(w.multiplier)}</span>
            </motion.div>
          ))}
          {!b?.lucky.length && <p className="label py-12 text-center text-paper/30">No hits yet.</p>}
        </Panel>
      </div>
    </div>
  );
}
