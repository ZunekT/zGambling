import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { useMyRank, useRanks, pct } from '@/lib/vip';
import type { Achievement } from '@/lib/rewards';
import { cn, fmt, fmtMult } from '@/lib/utils';
import { Icon } from '../ui/Icons';
import { RankEmblem } from './RankEmblem';

export const TIER_COLOR = { common: '#ece8df', rare: '#7fd6ff', epic: '#b69cff', legendary: '#e6c27a' } as const;

type Records = { bestMultiplier: number; biggestWin: number; bestStreak: number; favorites: { game: string; name: string; bets: number }[] };

/** One-line public bio under the name on the profile. */
export function BioEditor() {
  const bio = useStore((s) => s.user?.bio ?? '');
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(bio);
  useEffect(() => setText(bio), [bio]);
  if (!user) return null;
  const save = async () => {
    await api('/me/bio', { method: 'PUT', body: { bio: text } });
    setUser({ ...user, bio: text.replace(/\s+/g, ' ').trim().slice(0, 140) });
    setEdit(false);
    toast('Bio saved', { className: 'zg-toast' });
  };
  if (!edit)
    return (
      <button onClick={() => setEdit(true)} className="group mt-3 flex max-w-xl items-start gap-2 text-left">
        <span className={cn('serif text-xl italic leading-snug', bio ? 'text-paper/70' : 'text-paper/30')}>{bio || 'Add a line about yourself — it shows on your public card.'}</span>
        <span className="label mt-1.5 shrink-0 text-paper/30 transition group-hover:text-acid">Edit</span>
      </button>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="mt-3 flex max-w-xl items-center gap-2 border-b border-acid pb-1"
    >
      <input autoFocus value={text} onChange={(e) => setText(e.target.value.slice(0, 140))} onKeyDown={(e) => e.key === 'Escape' && setEdit(false)} className="serif min-w-0 flex-1 bg-transparent text-xl italic outline-none" placeholder="Say something" />
      <span className="num text-[10px] text-paper/30">{140 - text.length}</span>
      <button className="label h-8 rounded-[2px] bg-acid px-3 font-bold text-ink-0">Save</button>
    </form>
  );
}

/** Rank, records and the latest achievements on the private profile page. */
export function ProfileVip() {
  const user = useStore((s) => s.user)!;
  const rank = useMyRank();
  const ranks = useRanks();
  const [rec, setRec] = useState<Records | null>(null);
  const [ach, setAch] = useState<Achievement[]>([]);
  useEffect(() => {
    api<Records>(`/users/${encodeURIComponent(user.username)}`, { silent: true }).then(setRec).catch(() => {});
    api<Achievement[]>('/achievements', { silent: true }).then(setAch).catch(() => {});
  }, [user.username, user.betsCount]);
  const perks = ranks?.find((r) => r.key === rank?.key);
  const color = rank?.color ?? '#ece8df';
  const got = ach.filter((a) => a.unlockedAt).sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0));
  return (
    <div className="mt-3 grid gap-3 lg:grid-cols-[1.2fr_1fr_1.2fr]">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="relative overflow-hidden rounded-[4px] border border-paper/12 bg-ink-1/90 p-5">
        <div className="pointer-events-none absolute -left-10 -top-10 h-56 w-56 rounded-full blur-3xl" style={{ background: color, opacity: 0.16 }} />
        <div className="label relative flex justify-between text-paper/45">
          <span>VIP rank</span>
          <Link to="/vip" className="text-paper/45 hover:text-acid">Club →</Link>
        </div>
        <div className="relative mt-3 flex items-center gap-5">
          <RankEmblem rank={rank?.key ?? 'unranked'} color={color} size={96} glow shine />
          <div className="min-w-0">
            <div className="display text-5xl leading-none" style={{ color }}>{rank?.name ?? 'Unranked'}</div>
            {perks && (
              <div className="label mt-2 flex flex-wrap gap-x-3 gap-y-1 text-paper/50">
                <span>{pct(perks.rakeback)} rakeback</span>
                {perks.cashback > 0 && <span>{pct(perks.cashback)} cashback</span>}
                {perks.weekly > 0 && <span>{pct(perks.weekly, 2)} weekly</span>}
              </div>
            )}
          </div>
        </div>
        {rank?.next ? (
          <div className="relative mt-5">
            <div className="label flex justify-between text-paper/45">
              <span>Next · <span style={{ color: rank.next.color }}>{rank.next.name}</span></span>
              <span className="num">{fmt(user.totalWagered)} / {rank.next.min.toLocaleString('en-US')}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-[2px] bg-paper/10">
              <motion.div className="h-full" style={{ background: `linear-gradient(90deg, ${color}, ${rank.next.color})` }} initial={{ width: 0 }} animate={{ width: `${rank.progress * 100}%` }} transition={{ delay: 0.6, duration: 1.4, ease: [0.16, 1, 0.3, 1] }} />
            </div>
          </div>
        ) : (
          <p className="label relative mt-5 text-paper/45">The highest rank on the floor.</p>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32, duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="grid grid-rows-[auto_1fr] rounded-[4px] border border-paper/12 bg-ink-1/90 p-5">
        <div className="label text-paper/45">Records</div>
        <div className="mt-3 grid grid-cols-3 gap-px self-stretch bg-paper/10">
          {[
            { l: 'Best hit', v: rec ? fmtMult(rec.bestMultiplier) : '—', c: 'text-gold' },
            { l: 'Biggest win', v: rec ? fmt(rec.biggestWin) : '—', c: 'text-acid' },
            { l: 'Win streak', v: rec ? String(rec.bestStreak) : '—', c: 'text-paper' },
          ].map((s) => (
            <div key={s.l} className="flex flex-col justify-between bg-ink-1 p-3">
              <div className="label text-paper/40">{s.l}</div>
              <div className={cn('num mt-3 truncate text-xl font-semibold', s.c)}>{s.v}</div>
            </div>
          ))}
          <div className="col-span-3 bg-ink-1 p-3">
            <div className="label text-paper/40">Most played</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {rec?.favorites.length ? rec.favorites.map((f) => (
                <span key={f.game} className="rounded-[2px] border border-paper/12 px-2 py-1 text-[12px]">{f.name} <span className="num text-paper/40">{f.bets}</span></span>
              )) : <span className="label text-paper/30">Nothing yet</span>}
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.39, duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="rounded-[4px] border border-paper/12 bg-ink-1/90 p-5">
        <div className="label flex justify-between text-paper/45">
          <span>Achievements · {got.length}/{ach.length || '—'}</span>
          <Link to="/rewards#achievements" className="text-paper/45 hover:text-acid">All →</Link>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-paper/10">
          <div className="h-full bg-[linear-gradient(90deg,#d4ff3a,#7fd6ff,#b69cff,#e6c27a)]" style={{ width: `${ach.length ? (got.length / ach.length) * 100 : 0}%` }} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {got.slice(0, 6).map((a) => (
            <div key={a.key} className="flex items-center gap-2 rounded-[2px] border border-paper/10 px-2 py-1.5" title={a.desc}>
              <Icon.starFill size={14} style={{ color: TIER_COLOR[a.tier] }} />
              <span className="truncate text-[12px]">{a.name}</span>
            </div>
          ))}
          {!got.length && <p className="label col-span-2 py-6 text-center text-paper/30">Play a few rounds to unlock the first ones.</p>}
        </div>
      </motion.div>
    </div>
  );
}
