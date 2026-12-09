import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import { api } from '@/lib/api';
import { gameLabel } from '@/lib/games';
import { cn, fmt, fmtMult, timeAgo } from '@/lib/utils';
import { FairnessPanel } from '@/components/FairnessPanel';
import { Button } from '@/components/ui/Button';
import { Coins } from '@/components/ui/Coins';
import { GameIcon } from '@/components/ui/Icons';
import { StretchText } from '@/components/home/StretchText';
import { ObjectView } from '@/three/ObjectView';
import { TIERS, levelInfo, rewardFor } from '@/lib/levels';
import { BioEditor, ProfileVip } from '@/components/vip/ProfileExtras';

type Bet = { id: number; game: string; amount: number; multiplier: number; payout: number; created_at: number; nonce: number };
type Stats = { perGame: { game: string; bets: number; wagered: number; paid: number; best: number }[]; curve: { i: number; profit: number }[] };

export default function Profile() {
  const user = useStore((s) => s.user);
  const openAuth = useStore((s) => s.openAuth);
  const [bets, setBets] = useState<Bet[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [pw, setPw] = useState({ current: '', next: '' });
  useEffect(() => {
    if (!user) return;
    api<Bet[]>('/me/bets').then(setBets);
    api<Stats>('/me/stats').then(setStats);
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user)
    return (
      <div className="grid min-h-[70vh] place-items-center text-center">
        <div>
          <div className="display text-8xl">Who are you?</div>
          <Button className="mt-6" label="Log in →" onClick={() => openAuth('login')} />
        </div>
      </div>
    );

  const profit = user.totalWon - user.totalWagered;
  const lv = levelInfo(user.totalWagered);
  const input = 'h-11 w-full border-b border-paper/15 bg-transparent outline-none transition-colors focus:border-acid';
  return (
    <div className="mx-auto max-w-[1500px] px-3 pt-6 md:px-8">
      <div className="label flex justify-between border-b border-paper/10 pb-3 text-paper/40">
        <span>(P) Player file</span>
        <span>joined {new Date(user.createdAt).toLocaleDateString()}</span>
      </div>
      <div className="mt-6 grid items-end gap-6 lg:grid-cols-[1fr_auto_300px]">
        <div>
          <span className={cn('label px-1.5 py-0.5 font-bold', user.role === 'admin' ? 'bg-gold text-ink-0' : 'bg-paper/10 text-paper/60')}>{user.role}</span>
          <h1 className="mt-3 text-[clamp(4rem,11vw,10rem)] leading-none">
            <StretchText text={user.username} delay={0.25} />
          </h1>
          <BioEditor />
        </div>
        <div className="text-right">
          <div className="label text-paper/40">Balance</div>
          <Coins value={user.balance} className="text-4xl font-semibold" />
        </div>
        <div className="relative hidden h-44 lg:block">
          <ObjectView kind="coinflip" className="absolute inset-0" distance={5} active />
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="mt-8 grid overflow-hidden rounded-[4px] border border-paper/12 md:grid-cols-[auto_1fr]">
        <div className="flex items-end gap-4 border-b border-paper/10 bg-acid px-6 py-5 text-ink-0 md:border-b-0 md:border-r">
          <div>
            <div className="label opacity-60">Level</div>
            <div className="display text-[120px] leading-[0.8]">{String(lv.level).padStart(2, '0')}</div>
          </div>
          <div className="pb-2">
            <div className="display text-3xl leading-none">{lv.tier}</div>
            <div className="label mt-1 opacity-60">{lv.xp.toLocaleString('en-US')} xp</div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-5 bg-ink-1/80 p-5">
          <div>
            <div className="label flex justify-between text-paper/45">
              <span>Level {lv.level} · {lv.levelXp.toLocaleString('en-US')} xp</span>
              <span>Level {lv.level + 1} · {lv.nextXp.toLocaleString('en-US')} xp · +{rewardFor(lv.level + 1)} coins</span>
            </div>
            <div className="relative mt-2 h-3 overflow-hidden rounded-[2px] bg-paper/10">
              <motion.div className="absolute inset-y-0 left-0 bg-acid" initial={{ width: 0 }} animate={{ width: `${lv.progress * 100}%` }} transition={{ delay: 0.5, duration: 1.4, ease: [0.16, 1, 0.3, 1] }} />
              <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_9px,rgba(8,8,10,.35)_9px_10px)]" />
            </div>
            <div className="label mt-2 text-paper/40">{Math.max(0, lv.nextXp - lv.xp).toLocaleString('en-US')} xp to go · every coin wagered on any game counts</div>
          </div>
          <div className="grid grid-cols-3 gap-px bg-paper/10 sm:grid-cols-6">
            {TIERS.map(([min, name]) => {
              const reached = lv.level >= min;
              const current = lv.tier === name;
              return (
                <div key={name} className={cn('px-3 py-2', current ? 'bg-paper text-ink-0' : 'bg-ink-1')}>
                  <div className={cn('label', current ? 'opacity-60' : 'text-paper/35')}>Lv {min}+</div>
                  <div className={cn('display mt-0.5 text-xl leading-none', !current && (reached ? 'text-paper' : 'text-paper/30'))}>{name}</div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>

      <ProfileVip />

      <div className="mt-3 grid gap-px bg-paper/10 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { l: 'Bets placed', v: user.betsCount.toLocaleString() },
          { l: 'Wagered', v: fmt(user.totalWagered) },
          { l: 'Paid back', v: fmt(user.totalWon) },
          { l: 'Net', v: `${profit >= 0 ? '+' : ''}${fmt(profit)}`, c: profit >= 0 ? 'text-acid' : 'text-ember' },
        ].map((s, i) => (
          <motion.div key={s.l} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.06 }} className="bg-ink-0/90 p-5">
            <div className="label text-paper/40">{s.l}</div>
            <div className={cn('display mt-2 text-6xl', s.c)}>{s.v}</div>
          </motion.div>
        ))}
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[1.5fr_1fr]">
        <div className="panel rounded-[4px] p-4">
          <div className="label mb-4 flex justify-between text-paper/50"><span>Profit curve</span><span>last 200 bets</span></div>
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={stats?.curve ?? []}>
                <defs>
                  <linearGradient id="pc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d4ff3a" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#d4ff3a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="i" hide />
                <YAxis stroke="rgba(236,232,223,.3)" fontSize={10} width={56} tickLine={false} axisLine={false} fontFamily="Martian Mono Variable" />
                <ReferenceLine y={0} stroke="rgba(236,232,223,.2)" strokeDasharray="4 4" />
                <Tooltip contentStyle={{ background: '#0d0d10', border: '1px solid rgba(236,232,223,.15)', borderRadius: 3, fontFamily: 'Martian Mono Variable', fontSize: 11 }} formatter={(v) => fmt(Number(v))} labelFormatter={() => ''} />
                <Area type="stepAfter" dataKey="profit" stroke="#d4ff3a" strokeWidth={1.6} fill="url(#pc)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 border-t border-paper/10">
            {stats?.perGame.map((g) => (
              <div key={g.game} className="flex items-center gap-3 border-b border-paper/[.06] py-2.5">
                <GameIcon id={g.game} size={16} className="text-paper/50" />
                <span className="flex-1 truncate text-sm">{gameLabel(g.game)}</span>
                <span className="label text-paper/40">{g.bets} bets · best {fmtMult(g.best)}</span>
                <span className={cn('num w-24 text-right text-sm font-semibold', g.paid - g.wagered >= 0 ? 'text-acid' : 'text-ember')}>{fmt(g.paid - g.wagered)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <div className="panel rounded-[4px] p-4">
            <div className="label mb-4 text-paper/50">Provably fair</div>
            <FairnessPanel />
          </div>
          <div className="panel rounded-[4px] p-4">
            <div className="label mb-2 text-paper/50">Change password</div>
            <div className="space-y-3">
              <input className={input} type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
              <input className={input} type="password" placeholder="New password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
              <Button variant="ghost" className="mt-2 w-full" label="Update password" onClick={async () => { await api('/auth/password', { body: pw }); toast('Password changed', { className: 'zg-toast' }); setPw({ current: '', next: '' }); }} />
            </div>
          </div>
        </div>
      </div>

      <div className="panel mt-3 overflow-hidden rounded-[4px]">
        <div className="label border-b border-paper/10 px-4 py-3 text-paper/60">My bets</div>
        <div className="max-h-[480px] overflow-y-auto" data-lenis-prevent>
          <table className="w-full text-[13px]">
            <thead className="label sticky top-0 bg-ink-1 text-left text-paper/35">
              <tr><th className="px-4 py-2 font-medium">Game</th><th className="font-medium">Stake</th><th className="font-medium">Mult</th><th className="font-medium">Payout</th><th className="hidden font-medium md:table-cell">Nonce</th><th className="pr-4 text-right font-medium">When</th></tr>
            </thead>
            <tbody>
              {bets.map((b) => (
                <tr key={b.id} className="border-t border-paper/[.05]">
                  <td className="px-4 py-2.5"><span className="flex items-center gap-2"><GameIcon id={b.game} size={14} className="text-paper/45" />{gameLabel(b.game)}</span></td>
                  <td className="num">{fmt(b.amount)}</td>
                  <td className={cn('num', b.payout > b.amount ? 'text-acid' : 'text-paper/35')}>{fmtMult(b.multiplier)}</td>
                  <td className={cn('num font-semibold', b.payout > b.amount ? 'text-acid' : 'text-paper/35')}>{fmt(b.payout)}</td>
                  <td className="num hidden text-paper/35 md:table-cell">{b.nonce}</td>
                  <td className="num pr-4 text-right text-paper/35">{timeAgo(b.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!bets.length && <p className="label py-12 text-center text-paper/30">No bets yet.</p>}
        </div>
      </div>
    </div>
  );
}
