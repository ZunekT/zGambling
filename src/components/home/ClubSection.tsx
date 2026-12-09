import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { api } from '@/lib/api';
import { useJackpot, useNow } from '@/lib/live';
import { useStore } from '@/lib/store';
import { pct, useMyRank, useRanks } from '@/lib/vip';
import { cn, fmt, timeAgo } from '@/lib/utils';
import { SectionHead } from '../ui/SectionHead';
import { Icon } from '../ui/Icons';
import { RankEmblem } from '../vip/RankEmblem';
import { openProfile } from '../vip/ProfileModal';

type JackpotInfo = { amount: number; enabled: boolean; odds: number; recent: { username: string; game: string; amount: number; time: number }[] };
type RaceInfo = { enabled: boolean; endsAt: number; prize: number; split: number[]; standings: { position: number; username: string; wagered: number; prize: number }[] };

const REWARDS = [
  { k: 'Rakeback', d: 'up to 25% of the edge, back on every bet', i: <Icon.percent size={18} /> },
  { k: 'Daily wheel', d: 'one free spin a day, prizes grow with rank', i: <Icon.spin size={18} /> },
  { k: 'Missions', d: 'three fresh goals every day', i: <Icon.target size={18} /> },
  { k: 'Reloads', d: 'weekly and monthly, on what you wagered', i: <Icon.repeat size={18} /> },
  { k: 'Cashback', d: 'a slice of a losing week comes home', i: <Icon.shield size={18} /> },
  { k: 'Rain', d: 'coin showers in the chat', i: <Icon.rain size={18} /> },
  { k: 'Promo codes', d: 'dropped by the house', i: <Icon.ticket size={18} /> },
  { k: 'Referrals', d: 'a cut of every friend’s wager', i: <Icon.users size={18} /> },
];

function Ladder() {
  const ranks = useRanks();
  const mine = useMyRank();
  const signedIn = useStore((s) => !!s.user);
  return (
    <div className="relative overflow-hidden rounded-[4px] border border-paper/12 bg-ink-1/90 p-5 md:p-7">
      <div className="pointer-events-none absolute -left-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full blur-3xl" style={{ background: mine?.color ?? '#d4ff3a', opacity: 0.12 }} />
      <div className="label relative flex justify-between text-paper/45">
        <span>VIP club · 11 ranks</span>
        <span>{signedIn && mine ? <>you are <span style={{ color: mine.color }}>{mine.name}</span></> : 'earned by lifetime wager'}</span>
      </div>
      <h3 className="display relative mt-4 max-w-xl text-[clamp(2.6rem,5vw,4.6rem)] leading-[0.88]">
        Climb once. <span className="serif text-[0.8em] italic text-gold">Keep it forever.</span>
      </h3>
      {/* the ladder as a rising staircase of emblems */}
      <div className="relative mt-8 flex items-end gap-1.5 overflow-x-auto pb-2 md:grid md:grid-cols-11 md:gap-1 md:overflow-visible" data-lenis-prevent>
        {(ranks ?? []).map((r, i) => {
          const here = mine?.key === r.key;
          const reached = mine ? i <= mine.index : i === 0;
          return (
            <motion.div
              key={r.key}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="flex w-16 shrink-0 flex-col items-center md:w-auto md:min-w-0"
              style={{ paddingBottom: i * 7 }}
            >
              <div className={cn('relative grid place-items-center rounded-[3px] p-1.5 transition', here && 'bg-paper/[.06]')} style={here ? { boxShadow: `0 0 0 1px ${r.color}, 0 0 30px ${r.color}55` } : undefined}>
                <RankEmblem rank={r.key} color={r.color} size={i >= 7 ? 50 : 42} glow={here} className={cn(!reached && 'opacity-40 grayscale-[.6]')} />
                {here && <span className="label absolute -top-2 rounded-[2px] bg-acid px-1 text-[8px] font-bold text-ink-0">You</span>}
              </div>
              <div className="label mt-1.5 text-center text-[9px] leading-tight" style={{ color: reached ? r.color : 'rgba(236,232,223,.35)' }}>{r.name}</div>
              <div className="num text-[9px] text-paper/30">{r.min >= 1e6 ? `${r.min / 1e6}M` : r.min >= 1e3 ? `${r.min / 1e3}k` : r.min}</div>
            </motion.div>
          );
        })}
      </div>
      <div className="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-paper/10 pt-5">
        <div className="label flex flex-wrap gap-x-6 gap-y-1 text-paper/50">
          <span>Rakeback {ranks ? `${pct(ranks[0].rakeback)}–${pct(ranks[ranks.length - 1].rakeback)}` : ''}</span>
          <span>Rank-up drops up to {ranks ? fmt(ranks[ranks.length - 1].reward, 0) : ''}</span>
          <span>Daily wheel up to ×{ranks ? ranks[ranks.length - 1].wheel : ''}</span>
        </div>
        <Link to="/vip" className="group flex items-center gap-2 rounded-[3px] border border-gold/50 px-4 py-2.5 text-gold transition hover:bg-gold hover:text-ink-0">
          <Icon.crown size={16} />
          <span className="label font-bold">The VIP club</span>
          <Icon.arrowUpRight size={14} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
}

function Jackpot() {
  const live = useJackpot((s) => s.amount);
  const [info, setInfo] = useState<JackpotInfo | null>(null);
  useEffect(() => {
    api<JackpotInfo>('/jackpot', { silent: true }).then(setInfo).catch(() => {});
  }, []);
  const amount = live || info?.amount || 0;
  if (info && !info.enabled) return null;
  const last = info?.recent[0];
  return (
    <div className="relative overflow-hidden rounded-[4px] border border-gold/30 bg-[radial-gradient(ellipse_at_top,rgba(230,194,122,.16),transparent_65%),#0d0d10] p-5 md:p-6">
      <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(rgba(230,194,122,.5) 1px, transparent 1.4px)', backgroundSize: '12px 12px', maskImage: 'linear-gradient(180deg, black, transparent 70%)' }} />
      <div className="label relative flex items-center justify-between text-gold/70">
        <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 animate-blink rounded-full bg-gold" /> Progressive jackpot</span>
        <span>{info ? `1 in ${(info.odds / 1e6).toFixed(1)}M per coin` : ''}</span>
      </div>
      <div className="display relative mt-3 text-[clamp(3.2rem,6vw,5.4rem)] leading-none text-gold [text-shadow:0_0_40px_rgba(230,194,122,.45)]">
        <NumberFlow value={amount} format={{ maximumFractionDigits: 0 }} />
      </div>
      <p className="serif relative mt-2 text-lg leading-snug text-paper/60">A slice of every stake feeds the pot. Any bet, on any game, can take all of it.</p>
      <div className="label relative mt-4 border-t border-gold/15 pt-3 text-paper/45">
        {last ? (
          <span>
            Last hit · <button onClick={() => openProfile(last.username)} className="text-paper hover:underline">{last.username}</button> on {last.game} · <span className="text-gold">{fmt(last.amount, 0)}</span> · {timeAgo(last.time)} ago
          </span>
        ) : (
          <span>Never hit yet. First one makes history.</span>
        )}
      </div>
    </div>
  );
}

function Race() {
  const [race, setRace] = useState<RaceInfo | null>(null);
  const now = useNow(1000);
  useEffect(() => {
    api<RaceInfo>('/race', { silent: true }).then(setRace).catch(() => {});
  }, []);
  if (!race?.enabled) return null;
  const left = Math.max(0, race.endsAt - now);
  const hh = String(Math.floor(left / 3600000)).padStart(2, '0');
  const mm = String(Math.floor((left % 3600000) / 60000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  return (
    <Link to="/leaderboard" className="group relative block overflow-hidden rounded-[4px] border border-paper/12 bg-ink-1/90 p-5 transition hover:border-acid/50 md:p-6">
      <div className="label flex items-center justify-between text-paper/45">
        <span className="flex items-center gap-2 text-acid"><Icon.flame size={14} /> Daily race</span>
        <span className="num text-paper/70">{hh}:{mm}:{ss}</span>
      </div>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="display text-5xl">{race.prize.toLocaleString('en-US')}</span>
        <span className="serif text-lg italic text-paper/50">split by the top {race.split.length}</span>
      </div>
      <div className="mt-4 space-y-1.5">
        {[0, 1, 2].map((i) => {
          const r = race.standings[i];
          return (
            <div key={i} className="flex items-center gap-3 text-sm">
              <span className="num grid h-6 w-6 place-items-center rounded-[2px] text-[11px] font-bold text-ink-0" style={{ background: ['#e6c27a', '#cfd6e0', '#d08a5c'][i] }}>{i + 1}</span>
              <span className={cn('flex-1 truncate', !r && 'text-paper/30')}>{r?.username ?? 'open seat'}</span>
              <span className="num text-paper/50">{r ? fmt(r.wagered, 0) : '—'}</span>
              <span className="num w-16 text-right font-semibold text-acid">+{race.split[i].toLocaleString('en-US')}</span>
            </div>
          );
        })}
      </div>
      <div className="label mt-4 flex items-center gap-1.5 text-paper/40 transition group-hover:text-acid">See the full board <Icon.arrowUpRight size={12} /></div>
    </Link>
  );
}

/** Home: VIP ladder, the jackpot, today's race and everything the rewards hub pays. */
export function ClubSection({ index }: { index: string }) {
  return (
    <section className="mx-auto mt-32 max-w-[1680px] px-4 md:px-8">
      <SectionHead
        index={index}
        title="The club"
        aside="Every coin you wager climbs the ladder, feeds the jackpot and counts in today's race."
        meta={<Link to="/rewards" className="group flex items-center gap-2 text-paper/70 hover:text-acid">Rewards hub <Icon.arrowUpRight size={14} /></Link>}
      />
      <div className="mt-8 grid gap-3 xl:grid-cols-[1.55fr_1fr]">
        <Ladder />
        <div className="grid gap-3">
          <Jackpot />
          <Race />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-paper/10 bg-paper/10 md:grid-cols-4">
        {REWARDS.map((r, i) => (
          <motion.div key={r.k} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 4) * 0.06 }}>
            <Link to="/rewards" className="group flex h-full items-start gap-3 bg-ink-0/90 p-4 transition-colors hover:bg-ink-2">
              <span className="mt-0.5 text-paper/45 transition-colors group-hover:text-acid">{r.i}</span>
              <span>
                <span className="block text-[15px] font-semibold">{r.k}</span>
                <span className="block text-[12px] leading-snug text-paper/45">{r.d}</span>
              </span>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
