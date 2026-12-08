import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts';
import { useStore } from '@/lib/store';
import { api } from '@/lib/api';
import { gameEmoji, gameLabel } from '@/lib/games';
import { cn, fmt, fmtMult, timeAgo } from '@/lib/utils';
import { FairnessPanel } from '@/components/FairnessPanel';
import { Button } from '@/components/ui/Button';
import { Coins } from '@/components/ui/Coins';
import { toast } from 'sonner';
import DecryptedText from '@/components/reactbits/DecryptedText/DecryptedText';
import ElectricBorder from '@/components/reactbits/ElectricBorder/ElectricBorder';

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
      <div className="grid min-h-[50vh] place-items-center text-center">
        <div>
          <p className="mb-4 text-white/60">Log in to see your profile.</p>
          <Button onClick={() => openAuth('login')}>Log in</Button>
        </div>
      </div>
    );

  const profit = user.totalWon - user.totalWagered;
  const input = 'h-11 w-full rounded-xl bg-ink-950/70 px-3 outline-none ring-1 ring-white/10 focus:ring-neon-violet/60';
  return (
    <div className="space-y-6">
      <ElectricBorder color="#8b5cf6" speed={0.6} chaos={0.4} borderRadius={28} className="rounded-[28px]">
        <div className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(ellipse_at_0%_0%,#ff2bd633,transparent_50%),radial-gradient(ellipse_at_100%_100%,#22d3ee33,transparent_50%),#0a0717] p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-5">
            <motion.div initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ type: 'spring', stiffness: 100 }} className="grid h-20 w-20 place-items-center rounded-3xl bg-[linear-gradient(135deg,#ff2bd6,#8b5cf6,#22d3ee)] font-display text-4xl font-black uppercase shadow-[0_0_40px_-6px_#ff2bd6]" style={{ transformPerspective: 500 }}>
              {user.username[0]}
            </motion.div>
            <div className="flex-1">
              <h1 className="font-display text-3xl font-black">
                <DecryptedText text={user.username} animateOn="view" sequential speed={40} />
              </h1>
              <div className="mt-1 flex gap-2 text-xs">
                <span className={cn('rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider', user.role === 'admin' ? 'bg-neon-gold/20 text-neon-gold' : 'bg-white/10 text-white/60')}>{user.role}</span>
                <span className="text-white/40">Joined {new Date(user.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold uppercase tracking-widest text-white/40">Balance</div>
              <Coins value={user.balance} className="text-3xl font-black text-neon-gold" />
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { l: 'Bets', v: user.betsCount.toLocaleString() },
              { l: 'Wagered', v: fmt(user.totalWagered) },
              { l: 'Won', v: fmt(user.totalWon) },
              { l: 'Net profit', v: `${profit >= 0 ? '+' : ''}${fmt(profit)}`, c: profit >= 0 ? 'text-win' : 'text-neon-red' },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl bg-white/[.04] p-4 ring-1 ring-white/5">
                <div className="text-[11px] font-bold uppercase tracking-widest text-white/40">{s.l}</div>
                <div className={cn('mt-1 font-mono text-xl font-bold', s.c)}>{s.v}</div>
              </div>
            ))}
          </div>
        </div>
      </ElectricBorder>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="glass rounded-3xl p-5">
          <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">Profit curve (last 200 bets)</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={stats?.curve ?? []}>
                <defs>
                  <linearGradient id="pc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ff2bd6" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#ff2bd6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="i" hide />
                <YAxis stroke="#ffffff40" fontSize={11} width={50} />
                <ReferenceLine y={0} stroke="#ffffff30" />
                <Tooltip contentStyle={{ background: '#0f0b20', border: '1px solid #ffffff20', borderRadius: 12 }} formatter={(v) => fmt(Number(v))} labelFormatter={() => ''} />
                <Area type="monotone" dataKey="profit" stroke="#ff2bd6" strokeWidth={2} fill="url(#pc)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {stats?.perGame.map((g) => (
              <div key={g.game} className="flex items-center gap-3 rounded-2xl bg-white/[.03] p-3 ring-1 ring-white/5">
                <span className="text-2xl">{gameEmoji(g.game)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{gameLabel(g.game)}</div>
                  <div className="text-xs text-white/40">{g.bets} bets · best {fmtMult(g.best)}</div>
                </div>
                <div className={cn('font-mono text-sm font-bold', g.paid - g.wagered >= 0 ? 'text-win' : 'text-neon-red')}>{fmt(g.paid - g.wagered)}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-6">
          <div className="glass rounded-3xl p-5">
            <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">🛡️ Provably fair</h3>
            <FairnessPanel />
          </div>
          <div className="glass rounded-3xl p-5">
            <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">Change password</h3>
            <div className="space-y-2">
              <input className={input} type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
              <input className={input} type="password" placeholder="New password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
              <Button variant="glass" className="w-full" onClick={async () => { await api('/auth/password', { body: pw }); toast.success('Password changed'); setPw({ current: '', next: '' }); }}>
                Update password
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="glass overflow-hidden rounded-3xl">
        <h3 className="border-b border-white/5 px-5 py-4 font-display text-sm font-bold uppercase tracking-widest">My bets</h3>
        <div className="max-h-[480px] overflow-y-auto" data-lenis-prevent>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-ink-900/95 text-left text-[11px] uppercase tracking-wider text-white/40">
              <tr><th className="px-5 py-2">Game</th><th>Bet</th><th>Multi</th><th>Payout</th><th className="hidden md:table-cell">Nonce</th><th className="pr-5 text-right">When</th></tr>
            </thead>
            <tbody>
              {bets.map((b) => (
                <tr key={b.id} className="border-t border-white/[.04]">
                  <td className="px-5 py-2.5">{gameEmoji(b.game)} {gameLabel(b.game)}</td>
                  <td className="font-mono">{fmt(b.amount)}</td>
                  <td className={cn('font-mono', b.payout > b.amount ? 'text-win' : 'text-white/40')}>{fmtMult(b.multiplier)}</td>
                  <td className={cn('font-mono font-bold', b.payout > b.amount ? 'text-win' : 'text-white/40')}>{fmt(b.payout)}</td>
                  <td className="hidden font-mono text-white/40 md:table-cell">{b.nonce}</td>
                  <td className="pr-5 text-right text-white/40">{timeAgo(b.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!bets.length && <p className="py-10 text-center text-sm text-white/40">No bets yet.</p>}
        </div>
      </div>
    </div>
  );
}
