import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Route, Routes } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { ORIGINALS, gameLabel } from '@/lib/games';
import { useSlots } from '@/lib/slots';
import { cn, fmt, fmtMult, timeAgo, timeLeft } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { CoinIcon } from '@/components/ui/Coins';
import { Icon, GameIcon } from '@/components/ui/Icons';
import { StretchText } from '@/components/home/StretchText';
import CountUp from '@/components/reactbits/CountUp/CountUp';
import { useRanks } from '@/lib/vip';

type AdminUser = {
  id: number; username: string; role: 'user' | 'admin'; balance: number; createdAt: number; lastBonusAt: number;
  totalWagered: number; totalWon: number; betsCount: number; banned: boolean; nonce: number; mutedUntil?: number; level?: number; tier?: string;
};

const input = 'h-11 w-full rounded-[3px] border border-paper/12 bg-ink-0/70 px-3 text-sm outline-none placeholder:text-paper/25 focus:border-acid';
const tooltip = { contentStyle: { background: '#0d0d10', border: '1px solid rgba(236,232,223,.15)', borderRadius: 3, fontSize: 11, fontFamily: 'Martian Mono Variable' } };
const axis = { stroke: 'rgba(236,232,223,.3)', fontSize: 10, tickLine: false, axisLine: false, fontFamily: 'Martian Mono Variable' } as const;

export default function Admin() {
  const user = useStore((s) => s.user);
  if (!user || user.role !== 'admin')
    return <div className="display grid min-h-[60vh] place-items-center text-7xl text-paper/30">Admins only.</div>;
  const tabs = [
    { to: '/admin', label: 'Dashboard', i: '01', end: true },
    { to: '/admin/users', label: 'Players', i: '02' },
    { to: '/admin/bets', label: 'Bets', i: '03' },
    { to: '/admin/transactions', label: 'Ledger', i: '04' },
    { to: '/admin/settings', label: 'House rules', i: '05' },
    { to: '/admin/promotions', label: 'Promotions', i: '06' },
  ];
  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-3 pt-6 md:px-8">
      <div className="label flex justify-between border-b border-paper/10 pb-3 text-paper/40">
        <span>(A) Control room</span>
        <span>signed in as {user.username}</span>
      </div>
      <h1 className="text-[clamp(4rem,11vw,10rem)] leading-none">
        <StretchText text="Control room" delay={0.25} />
      </h1>
      <div className="flex gap-px overflow-x-auto border border-paper/10 bg-paper/10">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cn('group relative flex min-w-[150px] flex-1 items-baseline gap-2 px-4 py-3 transition-colors', isActive ? 'bg-acid text-ink-0' : 'bg-ink-0/90 text-paper/60 hover:bg-ink-2 hover:text-paper')}>
            <span className="label opacity-50">{t.i}</span>
            <span className="display text-3xl">{t.label}</span>
          </NavLink>
        ))}
      </div>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<UsersTab />} />
        <Route path="bets" element={<BetsTab />} />
        <Route path="transactions" element={<TxTab />} />
        <Route path="settings" element={<SettingsTab />} />
        <Route path="promotions" element={<PromotionsTab />} />
      </Routes>
    </div>
  );
}

// ------------------------------------------------------------------ Dashboard
type Stats = {
  bets: number; wagered: number; paid: number; profit: number; users: number; banned: number; circulating: number;
  today: { bets: number; wagered: number; profit: number; players: number };
  perGame: { game: string; bets: number; wagered: number; paid: number; profit: number; rtp: number }[];
  chart: { day: string; bets: number; wagered: number; profit: number }[];
};

function Kpi({ label, value, decimals = 2, color, sub, i }: { label: string; value: number; decimals?: number; color?: string; sub?: string; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.7, ease: [0.16, 1, 0.3, 1] }} className="bg-ink-0/90 p-5">
      <div className="label text-paper/40">{label}</div>
      <div className={cn('display mt-2 text-5xl', color)}>
        <CountUp to={value} decimals={decimals} separator="," duration={1.2} trigger="load" />
      </div>
      {sub && <div className="label mt-2 text-paper/35">{sub}</div>}
    </motion.div>
  );
}

function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => {
    const load = () => api<Stats>('/admin/stats', { silent: true }).then(setS).catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);
  if (!s) return null;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-px bg-paper/10 lg:grid-cols-4">
        <Kpi i={0} label="House profit" value={s.profit} color={s.profit >= 0 ? 'text-acid' : 'text-ember'} sub={`RTP ${(s.wagered ? (s.paid / s.wagered) * 100 : 0).toFixed(2)}%`} />
        <Kpi i={1} label="Total wagered" value={s.wagered} sub={`${s.bets.toLocaleString()} bets`} />
        <Kpi i={2} label="Users" value={s.users} decimals={0} sub={`${s.banned} banned`} />
        <Kpi i={3} label="Coins in circulation" value={s.circulating} color="text-gold" />
        <Kpi i={4} label="24h wagered" value={s.today.wagered} sub={`${s.today.bets} bets`} />
        <Kpi i={5} label="24h profit" value={s.today.profit} color={s.today.profit >= 0 ? 'text-acid' : 'text-ember'} />
        <Kpi i={6} label="24h players" value={s.today.players} decimals={0} />
        <Kpi i={7} label="Paid out" value={s.paid} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="panel rounded-[4px] p-4">
          <div className="label mb-4 text-paper/50">Wagered & profit · 14 days</div>
          <div className="h-72">
            <ResponsiveContainer>
              <AreaChart data={s.chart}>
                <defs>
                  <linearGradient id="gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ece8df" stopOpacity={0.18} /><stop offset="100%" stopColor="#ece8df" stopOpacity={0} /></linearGradient>
                  <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d4ff3a" stopOpacity={0.35} /><stop offset="100%" stopColor="#d4ff3a" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(236,232,223,.05)" vertical={false} />
                <XAxis dataKey="day" {...axis} />
                <YAxis {...axis} width={50} />
                <Tooltip {...tooltip} />
                <Area type="stepAfter" dataKey="wagered" stroke="#ece8df" strokeWidth={1.4} fill="url(#gw)" />
                <Area type="stepAfter" dataKey="profit" stroke="#d4ff3a" strokeWidth={1.6} fill="url(#gp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel rounded-[4px] p-4">
          <div className="label mb-4 text-paper/50">Profit by game</div>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={s.perGame.slice(0, 12).map((g) => ({ ...g, name: gameLabel(g.game) }))}>
                <CartesianGrid stroke="rgba(236,232,223,.05)" vertical={false} />
                <XAxis dataKey="name" {...axis} interval={0} angle={-25} textAnchor="end" height={60} />
                <YAxis {...axis} width={50} />
                <Tooltip {...tooltip} cursor={{ fill: 'rgba(236,232,223,.04)' }} />
                <Bar dataKey="profit" fill="#d4ff3a" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      <div className="panel overflow-hidden rounded-[4px]">
        <table className="w-full text-[13px]">
          <thead className="label text-left text-paper/35">
            <tr><th className="px-4 py-3 font-medium">Game</th><th className="font-medium">Bets</th><th className="font-medium">Wagered</th><th className="font-medium">Paid</th><th className="font-medium">Profit</th><th className="pr-4 font-medium">Real RTP</th></tr>
          </thead>
          <tbody>
            {s.perGame.map((g) => (
              <tr key={g.game} className="border-t border-paper/[.05]">
                <td className="px-4 py-2.5"><span className="flex items-center gap-2"><GameIcon id={g.game} size={14} className="text-paper/45" />{gameLabel(g.game)}</span></td>
                <td className="num">{g.bets}</td>
                <td className="num">{fmt(g.wagered)}</td>
                <td className="num">{fmt(g.paid)}</td>
                <td className={cn('num font-semibold', g.profit >= 0 ? 'text-acid' : 'text-ember')}>{fmt(g.profit)}</td>
                <td className="num pr-4 text-paper/50">{(g.rtp * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Users
const tag = 'label rounded-[2px] px-1.5 py-0.5 font-bold';

function UsersTab() {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'newest' | 'balance' | 'wagered' | 'profit'>('newest');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const load = useCallback(() => api<AdminUser[]>(`/admin/users?q=${encodeURIComponent(q)}&sort=${sort}`, { silent: true }).then(setUsers).catch(() => {}), [q, sort]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-11 min-w-[220px] flex-1 items-center gap-2 border-b border-paper/15 focus-within:border-acid md:max-w-sm">
          <Icon.search size={16} className="text-paper/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players" className="w-full bg-transparent text-sm outline-none placeholder:text-paper/30" />
        </div>
        <Segmented className="w-full md:w-[440px]" value={sort} onChange={setSort} options={[{ value: 'newest', label: 'Newest' }, { value: 'balance', label: 'Balance' }, { value: 'wagered', label: 'Wagered' }, { value: 'profit', label: 'Profit' }]} />
      </div>
      <div className="panel overflow-hidden rounded-[4px]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead className="label text-left text-paper/35">
              <tr><th className="px-4 py-3 font-medium">Player</th><th className="font-medium">Lv</th><th className="font-medium">Balance</th><th className="font-medium">Wagered</th><th className="font-medium">Profit</th><th className="font-medium">Bets</th><th className="font-medium">Status</th><th className="pr-4" /></tr>
            </thead>
            <tbody>
              {users.map((u, i) => {
                const p = u.totalWon - u.totalWagered;
                return (
                  <motion.tr key={u.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 20) * 0.02 }} onClick={() => setSel(u.id)} data-cursor="OPEN" className="group cursor-pointer border-t border-paper/[.05] transition-colors hover:bg-paper hover:text-ink-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-8 w-8 place-items-center rounded-[2px] bg-paper/10 text-xs font-black uppercase group-hover:bg-ink-0 group-hover:text-paper">{u.username[0]}</span>
                        <div>
                          <div className="font-semibold">{u.username}</div>
                          <div className="label opacity-50">#{u.id} · {timeAgo(u.createdAt)} ago</div>
                        </div>
                      </div>
                    </td>
                    <td className="num opacity-70">{u.level ?? 1}</td>
                    <td className="num font-semibold">{fmt(u.balance)}</td>
                    <td className="num">{fmt(u.totalWagered)}</td>
                    <td className={cn('num', p >= 0 ? 'text-acid group-hover:text-ink-0' : 'text-ember')}>{fmt(p)}</td>
                    <td className="num opacity-60">{u.betsCount}</td>
                    <td>
                      <div className="flex gap-1">
                        {u.role === 'admin' && <span className={cn(tag, 'bg-gold text-ink-0')}>admin</span>}
                        {u.banned && <span className={cn(tag, 'bg-ember text-ink-0')}>banned</span>}
                        {(u.mutedUntil ?? 0) > Date.now() && <span className={cn(tag, 'border border-ember text-ember')}>muted</span>}
                        {!u.banned && u.role !== 'admin' && <span className={cn(tag, 'border border-current opacity-60')}>active</span>}
                      </div>
                    </td>
                    <td className="label pr-4 text-right">Manage →</td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
          {!users.length && <p className="label py-12 text-center text-paper/30">No players found.</p>}
        </div>
      </div>
      <UserDrawer id={sel} onClose={() => setSel(null)} onChange={load} />
    </div>
  );
}

type UserDetail = {
  user: AdminUser;
  bets: { id: number; game: string; amount: number; multiplier: number; payout: number; created_at: number }[];
  transactions: { id: number; kind: string; amount: number; reason: string | null; admin: string | null; created_at: number }[];
};

function UserDrawer({ id, onClose, onChange }: { id: number | null; onClose: () => void; onChange: () => void }) {
  const me = useStore((s) => s.user);
  const refreshMe = useStore((s) => s.refresh);
  const [d, setD] = useState<UserDetail | null>(null);
  const [amount, setAmount] = useState('100');
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState<'add' | 'remove' | 'set'>('add');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => id && api<UserDetail>(`/admin/users/${id}`).then(setD), [id]);
  useEffect(() => {
    setD(null);
    load();
  }, [load]);
  const after = async () => {
    await load();
    onChange();
    if (id === me?.id) refreshMe();
  };
  const ok = (m: string) => toast(m, { className: 'zg-toast' });
  const applyBalance = async () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n < 0) return toast.error('Enter a positive amount');
    setBusy(true);
    try {
      await api(`/admin/users/${id}/balance`, { body: { amount: mode === 'remove' ? -n : n, mode: mode === 'set' ? 'set' : 'add', reason } });
      ok(mode === 'set' ? `Balance set to ${fmt(n)}` : `${mode === 'add' ? 'Added' : 'Removed'} ${fmt(n)} coins`);
      setReason('');
      await after();
    } finally {
      setBusy(false);
    }
  };
  return createPortal(
    <AnimatePresence>
      {id && (
        <motion.div className="fixed inset-0 z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { delay: 0.2 } }}>
          <div className="absolute inset-0 bg-ink-0/75" onClick={onClose} />
          <motion.aside
            initial={{ clipPath: 'inset(0 0 0 100%)' }}
            animate={{ clipPath: 'inset(0 0 0 0%)' }}
            exit={{ clipPath: 'inset(0 0 0 100%)' }}
            transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
            className="absolute inset-y-0 right-0 w-full max-w-xl overflow-y-auto border-l border-paper/15 bg-ink-1"
            data-lenis-prevent
          >
            <div className="label sticky top-0 z-10 flex items-center justify-between border-b border-paper/10 bg-ink-1 px-5 py-3 text-paper/45">
              <span>(Player file) #{id}</span>
              <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-[2px] text-paper/60 hover:bg-paper hover:text-ink-0"><Icon.close size={15} /></button>
            </div>
            {!d ? (
              <div className="label py-20 text-center text-paper/30">Loading…</div>
            ) : (
              <div className="space-y-6 p-5">
                <div>
                  <div className="flex gap-1.5">
                    <span className={cn(tag, d.user.role === 'admin' ? 'bg-gold text-ink-0' : 'bg-paper/10 text-paper/60')}>{d.user.role}</span>
                    {d.user.banned && <span className={cn(tag, 'bg-ember text-ink-0')}>banned</span>}
                  </div>
                  <div className="display mt-3 text-7xl">{d.user.username}</div>
                  <div className="label mt-2 text-paper/40">level {d.user.level ?? 1} · {d.user.tier ?? 'Rookie'} · nonce {d.user.nonce} · joined {new Date(d.user.createdAt).toLocaleDateString()}</div>
                </div>
                <div className="border border-gold/40 bg-gold/[.06] p-4">
                  <div className="label text-paper/50">Balance</div>
                  <div className="num mt-1 flex items-center gap-2 text-4xl font-semibold"><CoinIcon className="h-7 w-7" /> {fmt(d.user.balance)}</div>
                </div>

                <div className="space-y-3">
                  <div className="label text-paper/50">(01) Adjust coins</div>
                  <Segmented value={mode} onChange={setMode} options={[{ value: 'add', label: '+ Add' }, { value: 'remove', label: '− Remove' }, { value: 'set', label: '= Set' }]} />
                  <input className={cn(input, 'num h-14 text-2xl')} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" />
                  <div className="grid grid-cols-5 gap-1.5">
                    {[100, 500, 1000, 10000, 100000].map((v) => (
                      <button key={v} onClick={() => setAmount(String(v))} className="label h-8 rounded-[2px] border border-paper/10 text-paper/60 hover:border-paper/40 hover:text-paper">{v >= 1000 ? `${v / 1000}k` : v}</button>
                    ))}
                  </div>
                  <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional, logged)" />
                  <Button variant={mode === 'remove' ? 'ember' : 'acid'} size="lg" className="w-full" loading={busy} onClick={applyBalance} label={mode === 'add' ? 'Add coins' : mode === 'remove' ? 'Remove coins' : 'Set balance'} />
                </div>

                <div className="space-y-2">
                  <div className="label text-paper/50">(02) Account</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant={d.user.banned ? 'paper' : 'ember'} disabled={d.user.id === me?.id} label={d.user.banned ? 'Unban' : 'Ban player'} onClick={async () => { await api(`/admin/users/${id}/ban`, { body: { banned: !d.user.banned } }); ok(d.user.banned ? 'Player unbanned' : 'Player banned'); after(); }} />
                    <Button variant="line" disabled={d.user.id === me?.id} label={d.user.role === 'admin' ? 'Revoke admin' : 'Make admin'} onClick={async () => { await api(`/admin/users/${id}/role`, { body: { role: d.user.role === 'admin' ? 'user' : 'admin' } }); ok('Role updated'); after(); }} />
                  </div>
                  <div className="flex items-center gap-1.5 border border-paper/10 p-1.5">
                    <span className="label flex-1 px-1.5 text-paper/50">
                      {(d.user.mutedUntil ?? 0) > Date.now() ? (
                        <span className="text-ember">Muted until {new Date(d.user.mutedUntil!).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                      ) : (
                        'Chat: can talk'
                      )}
                    </span>
                    {[
                      { m: 10, l: '10m' },
                      { m: 60, l: '1h' },
                      { m: 1440, l: '24h' },
                      { m: 0, l: 'Unmute' },
                    ].map((o) => (
                      <button
                        key={o.l}
                        disabled={d.user.id === me?.id}
                        onClick={async () => {
                          await api(`/admin/users/${id}/mute`, { body: { minutes: o.m } });
                          ok(o.m ? `Muted for ${o.l}` : 'Unmuted');
                          after();
                        }}
                        className={cn('label h-8 rounded-[2px] px-2.5 transition disabled:opacity-30', o.m ? 'border border-ember/40 text-ember hover:bg-ember hover:text-ink-0' : 'border border-paper/20 text-paper/70 hover:bg-paper hover:text-ink-0')}
                      >
                        {o.l}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input className={input} type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" />
                    <Button variant="ghost" className="shrink-0" label="Reset" onClick={async () => { await api(`/admin/users/${id}/password`, { body: { password: pw } }); setPw(''); ok('Password reset'); }} />
                  </div>
                </div>

                <div>
                  <div className="label mb-2 text-paper/50">(03) Recent bets</div>
                  <div className="border-t border-paper/10">
                    {d.bets.slice(0, 15).map((b) => (
                      <div key={b.id} className="flex items-center gap-3 border-b border-paper/[.05] py-2 text-[12px]">
                        <GameIcon id={b.game} size={14} className="text-paper/45" />
                        <span className="flex-1 truncate">{gameLabel(b.game)}</span>
                        <span className="num text-paper/50">{fmt(b.amount)}</span>
                        <span className={cn('num w-16 text-right', b.payout > b.amount ? 'text-acid' : 'text-paper/35')}>{fmtMult(b.multiplier)}</span>
                        <span className="num w-10 text-right text-paper/30">{timeAgo(b.created_at)}</span>
                      </div>
                    ))}
                    {!d.bets.length && <p className="label py-4 text-paper/30">No bets.</p>}
                  </div>
                </div>
                <div>
                  <div className="label mb-2 text-paper/50">(04) Coin ledger</div>
                  <div className="border-t border-paper/10">
                    {d.transactions.map((t) => (
                      <div key={t.id} className="flex items-center gap-3 border-b border-paper/[.05] py-2 text-[12px]">
                        <span className="label border border-paper/15 px-1.5 py-0.5 text-paper/60">{t.kind}</span>
                        <span className="flex-1 truncate text-paper/50">{t.reason ?? ''}{t.admin ? ` · by ${t.admin}` : ''}</span>
                        <span className={cn('num font-semibold', t.amount >= 0 ? 'text-acid' : 'text-ember')}>{t.amount >= 0 ? '+' : ''}{fmt(t.amount)}</span>
                      </div>
                    ))}
                    {!d.transactions.length && <p className="label py-4 text-paper/30">No adjustments yet.</p>}
                  </div>
                </div>
                <Button
                  variant="line"
                  className="w-full !border-ember/50 !text-ember"
                  disabled={d.user.id === me?.id}
                  label="Delete player permanently"
                  onClick={async () => {
                    if (!confirm(`Delete ${d.user.username}? This removes all their bets too.`)) return;
                    await api(`/admin/users/${id}`, { method: 'DELETE' });
                    ok('Player deleted');
                    onChange();
                    onClose();
                  }}
                />
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

// ------------------------------------------------------------------ Bets
function BetsTab() {
  const [userQ, setUserQ] = useState('');
  const [game, setGame] = useState('');
  const [bets, setBets] = useState<{ id: number; game: string; amount: number; multiplier: number; payout: number; created_at: number; username: string; nonce: number }[]>([]);
  useEffect(() => {
    const t = setTimeout(() => api(`/admin/bets?user=${encodeURIComponent(userQ)}&game=${encodeURIComponent(game)}`, { silent: true }).then(setBets).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [userQ, game]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <input className={cn(input, 'md:max-w-xs')} placeholder="Filter by player" value={userQ} onChange={(e) => setUserQ(e.target.value)} />
        <select className={cn(input, 'md:max-w-xs')} value={game} onChange={(e) => setGame(e.target.value)}>
          <option value="">All games</option>
          {ORIGINALS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </div>
      <div className="panel overflow-hidden rounded-[4px]">
        <div className="max-h-[70vh] overflow-auto" data-lenis-prevent>
          <table className="w-full min-w-[680px] text-[13px]">
            <thead className="label sticky top-0 bg-ink-1 text-left text-paper/35">
              <tr><th className="px-4 py-3 font-medium">#</th><th className="font-medium">Player</th><th className="font-medium">Game</th><th className="font-medium">Stake</th><th className="font-medium">Mult</th><th className="font-medium">Payout</th><th className="pr-4 text-right font-medium">When</th></tr>
            </thead>
            <tbody>
              {bets.map((b) => (
                <tr key={b.id} className="border-t border-paper/[.05]">
                  <td className="num px-4 py-2 text-paper/30">{b.id}</td>
                  <td className="font-medium">{b.username}</td>
                  <td><span className="flex items-center gap-2"><GameIcon id={b.game} size={14} className="text-paper/45" />{gameLabel(b.game)}</span></td>
                  <td className="num">{fmt(b.amount)}</td>
                  <td className={cn('num', b.payout > b.amount ? 'text-acid' : 'text-paper/35')}>{fmtMult(b.multiplier)}</td>
                  <td className={cn('num font-semibold', b.payout > b.amount ? 'text-acid' : 'text-paper/35')}>{fmt(b.payout)}</td>
                  <td className="num pr-4 text-right text-paper/35">{timeAgo(b.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!bets.length && <p className="label py-12 text-center text-paper/30">Nothing on the tape.</p>}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Transactions
function TxTab() {
  const [rows, setRows] = useState<{ id: number; username: string; admin: string | null; kind: string; amount: number; reason: string | null; created_at: number }[]>([]);
  useEffect(() => {
    api('/admin/transactions', { silent: true }).then(setRows).catch(() => {});
  }, []);
  return (
    <div className="panel overflow-hidden rounded-[4px]">
      <div className="max-h-[70vh] overflow-auto" data-lenis-prevent>
        <table className="w-full min-w-[680px] text-[13px]">
          <thead className="label sticky top-0 bg-ink-1 text-left text-paper/35">
            <tr><th className="px-4 py-3 font-medium">Player</th><th className="font-medium">Type</th><th className="font-medium">Amount</th><th className="font-medium">Reason</th><th className="font-medium">By</th><th className="pr-4 text-right font-medium">When</th></tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-paper/[.05]">
                <td className="px-4 py-2.5 font-medium">{t.username}</td>
                <td><span className="label border border-paper/15 px-1.5 py-0.5 text-paper/60">{t.kind}</span></td>
                <td className={cn('num font-semibold', t.amount >= 0 ? 'text-acid' : 'text-ember')}>{t.amount >= 0 ? '+' : ''}{fmt(t.amount)}</td>
                <td className="text-paper/55">{t.reason ?? '—'}</td>
                <td className="text-paper/55">{t.admin ?? 'system'}</td>
                <td className="num pr-4 text-right text-paper/35">{timeAgo(t.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="label py-12 text-center text-paper/30">The ledger is empty.</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Settings
type SiteSettings = {
  startingBalance: number; dailyBonus: number; minBet: number; maxBet: number; announcement: string; disabledGames: string[]; chatEnabled: boolean; levelRewards: boolean;
  rakebackEnabled: boolean; reloadsEnabled: boolean; missionsEnabled: boolean; jackpotEnabled: boolean; raceEnabled: boolean; tipsEnabled: boolean; rainEnabled: boolean; autoRain: boolean; referralsEnabled: boolean;
  jackpotSeed: number; jackpotRate: number; jackpotOdds: number; racePrize: number; rainAmount: number; rainEveryMin: number; referralBonus: number;
};

function SettingsTab() {
  const [s, setS] = useState<SiteSettings | null>(null);
  const [give, setGive] = useState({ amount: '100', reason: 'Community giveaway' });
  const slots = useSlots();
  const loadConfig = useStore((st) => st.loadConfig);
  useEffect(() => {
    api<SiteSettings>('/admin/settings').then(setS);
  }, []);
  if (!s) return null;
  const ok = (m: string) => toast(m, { className: 'zg-toast' });
  const save = async (patch: Partial<SiteSettings>) => {
    const r = await api<SiteSettings>('/admin/settings', { method: 'PUT', body: { ...s, ...patch } });
    setS(r);
    loadConfig();
    ok('House rules saved');
  };
  const toggleGame = (g: string) => {
    const next = s.disabledGames.includes(g) ? s.disabledGames.filter((x) => x !== g) : [...s.disabledGames, g];
    save({ disabledGames: next });
  };
  const num = (k: keyof SiteSettings, label: string) => (
    <label className="block">
      <span className="label mb-1.5 block text-paper/40">{label}</span>
      <input className={cn(input, 'num')} inputMode="decimal" value={String(s[k])} onChange={(e) => setS({ ...s, [k]: e.target.value as never })} />
    </label>
  );
  const box = 'panel space-y-4 rounded-[4px] p-5';
  return (
    <div className="grid gap-3 xl:grid-cols-2">
      <div className={box}>
        <div className="label text-paper/50">(01) Economy</div>
        <div className="grid grid-cols-2 gap-3">
          {num('startingBalance', 'Starting balance')}
          {num('dailyBonus', 'Daily bonus')}
          {num('minBet', 'Min stake')}
          {num('maxBet', 'Max stake')}
        </div>
        <Button className="w-full" label="Save economy" onClick={() => save({})} />
      </div>
      <div className={box}>
        <div className="label text-paper/50">(02) Announcement banner</div>
        <textarea className={cn(input, 'h-28 py-3')} value={s.announcement} onChange={(e) => setS({ ...s, announcement: e.target.value })} placeholder="Shown as a live marquee to everyone (empty = hidden)" />
        <div className="flex gap-2">
          <Button className="flex-1" label="Publish live" onClick={() => save({ announcement: s.announcement })} />
          <Button variant="ghost" label="Clear" onClick={() => save({ announcement: '' })} />
        </div>
      </div>
      <div className={cn(box, 'xl:col-span-2')}>
        <div className="label flex flex-wrap items-center justify-between gap-2 text-paper/50">
          <span>(03) Tables open / closed</span>
          <span className="text-paper/35">{s.disabledGames.length} closed · click to toggle</span>
        </div>
        <div className="grid grid-cols-2 gap-px bg-paper/10 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7">
          {ORIGINALS.map((g) => ({ id: g.id, icon: g.id, name: g.name })).map((g) => (
            <GameSwitch key={g.id} id={g.icon} name={g.name} off={s.disabledGames.includes(g.id)} onClick={() => toggleGame(g.id)} />
          ))}
        </div>
        <div className="label flex items-center justify-between pt-2 text-paper/50">
          <span>Slot machines</span>
          <button onClick={() => toggleGame('slots')} className={cn('label h-8 rounded-[2px] px-3 transition', s.disabledGames.includes('slots') ? 'bg-ember text-ink-0' : 'border border-paper/20 text-paper/70 hover:bg-paper hover:text-ink-0')}>
            {s.disabledGames.includes('slots') ? 'All slots closed · reopen' : 'Close all slots'}
          </button>
        </div>
        <div className={cn('grid grid-cols-2 gap-px bg-paper/10 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7', s.disabledGames.includes('slots') && 'pointer-events-none opacity-40')}>
          {(slots ?? []).map((sl) => (
            <GameSwitch key={sl.id} id={`slot:${sl.id}`} name={sl.name} off={s.disabledGames.includes(`slot:${sl.id}`)} onClick={() => toggleGame(`slot:${sl.id}`)} />
          ))}
        </div>
      </div>
      <div className={box}>
        <div className="label text-paper/50">(05) Floor features</div>
        <Toggle label="Live chat" sub="Players can post in the floor chat. Off hides the chat for everyone." on={s.chatEnabled} onChange={(v) => save({ chatEnabled: v })} />
        <Toggle label="Level-up rewards" sub="Pay 25 × level coins every time a player levels up." on={s.levelRewards} onChange={(v) => save({ levelRewards: v })} />
      </div>
      <div className={box}>
        <div className="label text-paper/50">(06) VIP & rewards</div>
        <Toggle label="Rakeback" sub="A share of the house edge on every bet goes back to the player; the rate grows with VIP rank." on={s.rakebackEnabled} onChange={(v) => save({ rakebackEnabled: v })} />
        <Toggle label="Reloads & wheel" sub="Weekly and monthly reloads, loss cashback and the daily wheel." on={s.reloadsEnabled} onChange={(v) => save({ reloadsEnabled: v })} />
        <Toggle label="Daily missions" sub="Three missions a day per player, paid on claim." on={s.missionsEnabled} onChange={(v) => save({ missionsEnabled: v })} />
        <Toggle label="Referrals" sub="Invite links pay a sign-up bonus and a commission on the friend's wagers." on={s.referralsEnabled} onChange={(v) => save({ referralsEnabled: v })} />
      </div>
      <div className={box}>
        <div className="label text-paper/50">(07) Social & events</div>
        <Toggle label="Progressive jackpot" sub="A slice of every stake feeds a jackpot any bet can hit." on={s.jackpotEnabled} onChange={(v) => save({ jackpotEnabled: v })} />
        <Toggle label="Daily race" sub="Top wagerers of the day split the race pool at midnight UTC." on={s.raceEnabled} onChange={(v) => save({ raceEnabled: v })} />
        <Toggle label="Tips" sub="Players can send coins to each other." on={s.tipsEnabled} onChange={(v) => save({ tipsEnabled: v })} />
        <Toggle label="Rain" sub="Coin showers in chat, from players or the house." on={s.rainEnabled} onChange={(v) => save({ rainEnabled: v })} />
      </div>
      <div className={box}>
        <div className="label flex items-center gap-2 text-paper/50"><Icon.gift size={14} className="text-gold" /> (04) Giveaway to everyone</div>
        <p className="serif text-lg text-paper/60">Adds coins to every non-banned account and drops a live notice for everyone online.</p>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <input className={cn(input, 'num')} value={give.amount} onChange={(e) => setGive({ ...give, amount: e.target.value })} placeholder="Amount" />
          <input className={input} value={give.reason} onChange={(e) => setGive({ ...give, reason: e.target.value })} placeholder="Reason" />
        </div>
        <Button variant="paper" className="w-full" label="Send giveaway" onClick={async () => { const r = await api('/admin/giveaway', { body: { amount: Number(give.amount), reason: give.reason } }); ok(`Sent to ${r.users} players`); }} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Promotions
type Promo = { code: string; amount: number; maxUses: number; uses: number; minRank: number; expiresAt: number; createdAt: number };
type Jackpot = { amount: number; enabled: boolean; odds: number; recent: { username: string; game: string; amount: number; time: number }[] };

function PromotionsTab() {
  const ranks = useRanks();
  const loadConfig = useStore((st) => st.loadConfig);
  const [s, setS] = useState<SiteSettings | null>(null);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [jp, setJp] = useState<Jackpot | null>(null);
  const [form, setForm] = useState({ code: '', amount: '100', maxUses: '50', expiresHours: '48', minRank: 0 });
  const [rain, setRain] = useState({ amount: '500', seconds: 60 });
  const [jpSet, setJpSet] = useState('');
  const ok = (m: string) => toast(m, { className: 'zg-toast' });
  const loadPromos = useCallback(() => api<Promo[]>('/admin/promo').then(setPromos), []);
  const loadJp = useCallback(() => api<Jackpot>('/admin/jackpot').then(setJp), []);
  useEffect(() => {
    api<SiteSettings>('/admin/settings').then(setS);
    loadPromos();
    loadJp();
  }, [loadPromos, loadJp]);
  if (!s) return null;
  const save = async (patch: Partial<SiteSettings>, msg = 'Saved') => {
    const r = await api<SiteSettings>('/admin/settings', { method: 'PUT', body: { ...s, ...patch } });
    setS(r);
    loadConfig();
    ok(msg);
  };
  const num = (k: keyof SiteSettings, label: string, hint?: string) => (
    <label className="block">
      <span className="label mb-1.5 block text-paper/40">{label}</span>
      <input className={cn(input, 'num')} inputMode="decimal" value={String(s[k])} onChange={(e) => setS({ ...s, [k]: e.target.value as never })} />
      {hint && <span className="label mt-1 block text-paper/30">{hint}</span>}
    </label>
  );
  const box = 'panel space-y-4 rounded-[4px] p-5';
  const rankName = (i: number) => ranks?.[i]?.name ?? (i ? `Rank ${i}` : 'Anyone');
  return (
    <div className="grid gap-3 xl:grid-cols-2">
      <div className={cn(box, 'xl:col-span-2')}>
        <div className="label flex items-center gap-2 text-paper/50"><Icon.ticket size={14} className="text-ember" /> (01) Promo codes</div>
        <div className="grid items-end gap-2 md:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr_auto]">
          <label className="block">
            <span className="label mb-1.5 block text-paper/40">Code</span>
            <input className={cn(input, 'uppercase')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.replace(/[^\w-]/g, '').slice(0, 32) })} placeholder="Empty = random" />
          </label>
          <label className="block">
            <span className="label mb-1.5 block text-paper/40">Coins each</span>
            <input className={cn(input, 'num')} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </label>
          <label className="block">
            <span className="label mb-1.5 block text-paper/40">Max uses</span>
            <input className={cn(input, 'num')} value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} />
          </label>
          <label className="block">
            <span className="label mb-1.5 block text-paper/40">Expires in (h, 0 = never)</span>
            <input className={cn(input, 'num')} value={form.expiresHours} onChange={(e) => setForm({ ...form, expiresHours: e.target.value })} />
          </label>
          <label className="block">
            <span className="label mb-1.5 block text-paper/40">Who can redeem</span>
            <select className={input} value={form.minRank} onChange={(e) => setForm({ ...form, minRank: Number(e.target.value) })}>
              {(ranks ?? [{ index: 0, name: 'Anyone' }]).map((r, i) => <option key={i} value={i}>{i ? `${r.name} and up` : 'Anyone'}</option>)}
            </select>
          </label>
          <Button label="Create code" onClick={async () => {
            const p = await api<Promo>('/admin/promo', { body: { code: form.code, amount: Number(form.amount), maxUses: Number(form.maxUses), expiresHours: Number(form.expiresHours), minRank: form.minRank } });
            navigator.clipboard?.writeText(p.code).catch(() => {});
            ok(`Code ${p.code} created and copied`);
            setForm({ ...form, code: '' });
            loadPromos();
          }} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="label text-left text-paper/35">
              <tr><th className="py-2 font-medium">Code</th><th className="font-medium">Coins</th><th className="font-medium">Used</th><th className="font-medium">Min rank</th><th className="font-medium">Expires</th><th /></tr>
            </thead>
            <tbody>
              {promos.map((p) => {
                const expired = p.expiresAt > 0 && p.expiresAt < Date.now();
                const full = p.uses >= p.maxUses;
                return (
                  <tr key={p.code} className={cn('border-t border-paper/[.06]', (expired || full) && 'text-paper/35')}>
                    <td className="py-2.5"><button onClick={() => { navigator.clipboard?.writeText(p.code).catch(() => {}); ok('Copied'); }} className="num font-semibold hover:text-acid">{p.code}</button></td>
                    <td className="num">{fmt(p.amount)}</td>
                    <td className="num">
                      <span className="mr-2">{p.uses}/{p.maxUses}</span>
                      <span className="inline-block h-1 w-16 overflow-hidden rounded-full bg-paper/10 align-middle"><span className="block h-full bg-acid" style={{ width: `${Math.min(100, (p.uses / p.maxUses) * 100)}%` }} /></span>
                    </td>
                    <td>{rankName(p.minRank)}</td>
                    <td className="num">{p.expiresAt ? (expired ? 'expired' : `${timeLeft(p.expiresAt)} left`) : 'never'}</td>
                    <td className="text-right">
                      <button onClick={async () => { if (!confirm(`Delete ${p.code}?`)) return; await api(`/admin/promo/${encodeURIComponent(p.code)}`, { method: 'DELETE' }); loadPromos(); }} className="label h-7 rounded-[2px] px-2 text-ember transition hover:bg-ember hover:text-ink-0">Delete</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!promos.length && <p className="label py-8 text-center text-paper/30">No codes yet.</p>}
        </div>
      </div>

      <div className={box}>
        <div className="label flex items-center gap-2 text-paper/50"><Icon.rain size={14} className="text-[#7fd6ff]" /> (02) Rain</div>
        <p className="serif text-lg text-paper/60">Drops a coin shower into the chat. Everyone who catches it before the timer runs out gets an equal share.</p>
        <div className="grid grid-cols-[1fr_auto_auto] gap-2">
          <input className={cn(input, 'num')} value={rain.amount} onChange={(e) => setRain({ ...rain, amount: e.target.value })} placeholder="Coins" />
          <select className={input} value={rain.seconds} onChange={(e) => setRain({ ...rain, seconds: Number(e.target.value) })}>
            {[30, 60, 90, 120, 180].map((x) => <option key={x} value={x}>{x}s</option>)}
          </select>
          <Button variant="paper" label="Make it rain" onClick={async () => { await api('/admin/rain', { body: { amount: Number(rain.amount), seconds: rain.seconds } }); ok('Rain is falling'); }} />
        </div>
        <Toggle label="Automatic rain" sub="The house rains on its own while two or more players are online." on={s.autoRain} onChange={(v) => save({ autoRain: v })} />
        <div className="grid grid-cols-2 gap-3">
          {num('rainAmount', 'Auto rain coins')}
          {num('rainEveryMin', 'Every (minutes)')}
        </div>
        <Button variant="ghost" className="w-full" label="Save rain settings" onClick={() => save({}, 'Rain settings saved')} />
      </div>

      <div className={box}>
        <div className="label flex items-center gap-2 text-paper/50"><Icon.crown size={14} className="text-gold" /> (03) Progressive jackpot</div>
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="label text-paper/40">Pot right now</div>
            <div className="display text-6xl text-gold">{jp ? fmt(jp.amount) : '—'}</div>
          </div>
          <div className="flex gap-2">
            <input className={cn(input, 'num w-32')} value={jpSet} onChange={(e) => setJpSet(e.target.value)} placeholder="Set to" />
            <Button variant="ghost" label="Set" onClick={async () => { await api('/admin/jackpot', { body: { amount: Number(jpSet) } }); setJpSet(''); loadJp(); ok('Jackpot updated'); }} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {num('jackpotSeed', 'Reseed at', 'after a hit')}
          {num('jackpotRate', 'Feed rate', `${(Number(s.jackpotRate) * 100).toFixed(2)}% of stakes`)}
          {num('jackpotOdds', 'Odds 1 in', 'per 1-coin bet')}
        </div>
        <Button variant="ghost" className="w-full" label="Save jackpot settings" onClick={() => save({}, 'Jackpot settings saved')} />
        <div>
          <div className="label border-b border-paper/10 pb-2 text-paper/40">Recent hits</div>
          {jp?.recent.map((r, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-paper/[.06] py-2 text-[13px]">
              <span className="flex-1 font-medium">{r.username}</span>
              <span className="label text-paper/40">{r.game}</span>
              <span className="num font-semibold text-gold">{fmt(r.amount)}</span>
              <span className="label w-16 text-right text-paper/30">{timeAgo(r.time)}</span>
            </div>
          ))}
          {!jp?.recent.length && <p className="label py-6 text-center text-paper/30">Never hit yet.</p>}
        </div>
      </div>

      <div className={box}>
        <div className="label flex items-center gap-2 text-paper/50"><Icon.flame size={14} className="text-acid" /> (04) Daily race</div>
        <p className="serif text-lg text-paper/60">The ten biggest wagerers of the UTC day split the pool: 30 / 18 / 12 / 9 / 7 / 6 / 5 / 5 / 4 / 4 %.</p>
        {num('racePrize', 'Pool (coins)')}
        <Button variant="ghost" className="w-full" label="Save race pool" onClick={() => save({}, 'Race pool saved')} />
      </div>

      <div className={box}>
        <div className="label flex items-center gap-2 text-paper/50"><Icon.users size={14} className="text-ice" /> (05) Referrals</div>
        <p className="serif text-lg text-paper/60">A friend who signs up with an invite link gets this bonus on top of the starting balance. The inviter earns a commission on the friend's wagers.</p>
        {num('referralBonus', 'Sign-up bonus (coins)')}
        <Button variant="ghost" className="w-full" label="Save referral bonus" onClick={() => save({}, 'Referral bonus saved')} />
      </div>
    </div>
  );
}

function GameSwitch({ id, name, off, onClick }: { id: string; name: string; off: boolean; onClick: () => void }) {
  return (
    <motion.button whileTap={{ scale: 0.97 }} onClick={onClick} className={cn('flex items-center gap-2 px-3 py-3 text-left transition-colors', off ? 'bg-ink-0 text-paper/35' : 'bg-ink-2 text-paper hover:bg-ink-3')}>
      <GameIcon id={id} size={15} />
      <span className={cn('flex-1 truncate text-[13px]', off && 'line-through')}>{name}</span>
      <span className={cn('h-2 w-2 shrink-0', off ? 'bg-ember' : 'bg-acid')} />
    </motion.button>
  );
}

function Toggle({ label, sub, on, onChange }: { label: string; sub: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} className="flex w-full items-center gap-4 border-t border-paper/10 pt-4 text-left">
      <div className="flex-1">
        <div className="display text-3xl">{label}</div>
        <p className="serif text-lg leading-tight text-paper/55">{sub}</p>
      </div>
      <span className={cn('relative h-7 w-12 shrink-0 rounded-full border transition-colors', on ? 'border-acid bg-acid' : 'border-paper/25 bg-ink-0')}>
        <motion.span className={cn('absolute top-[3px] h-5 w-5 rounded-full', on ? 'bg-ink-0' : 'bg-paper/60')} animate={{ left: on ? 24 : 3 }} transition={{ type: 'spring', stiffness: 600, damping: 32 }} />
      </span>
    </button>
  );
}
