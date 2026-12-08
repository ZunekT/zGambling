import { useCallback, useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Users, ListOrdered, Receipt, Settings, Search, Ban, ShieldCheck, Trash2, KeyRound, Plus, Minus, Equal, Gift, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { ORIGINALS, gameEmoji, gameLabel } from '@/lib/games';
import { cn, fmt, fmtMult, timeAgo } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { CoinIcon } from '@/components/ui/Coins';
import CountUp from '@/components/reactbits/CountUp/CountUp';
import GradientText from '@/components/reactbits/GradientText/GradientText';
import SpotlightCard from '@/components/reactbits/SpotlightCard/SpotlightCard';

type AdminUser = {
  id: number; username: string; role: 'user' | 'admin'; balance: number; createdAt: number; lastBonusAt: number;
  totalWagered: number; totalWon: number; betsCount: number; banned: boolean; nonce: number;
};

const input = 'h-11 w-full rounded-xl bg-ink-950/70 px-3 text-sm outline-none ring-1 ring-white/10 placeholder:text-white/25 focus:ring-2 focus:ring-neon-violet/60';
const tooltip = { contentStyle: { background: '#0f0b20', border: '1px solid #ffffff20', borderRadius: 12, fontSize: 12 } };

export default function Admin() {
  const user = useStore((s) => s.user);
  if (!user || user.role !== 'admin')
    return <div className="grid min-h-[50vh] place-items-center text-white/50">🔒 Admins only.</div>;
  const tabs = [
    { to: '/admin', label: 'Dashboard', icon: <BarChart3 size={16} />, end: true },
    { to: '/admin/users', label: 'Users', icon: <Users size={16} /> },
    { to: '/admin/bets', label: 'Bets', icon: <ListOrdered size={16} /> },
    { to: '/admin/transactions', label: 'Transactions', icon: <Receipt size={16} /> },
    { to: '/admin/settings', label: 'Settings', icon: <Settings size={16} /> },
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-[.3em] text-neon-gold">Control room</div>
          <GradientText className="font-display text-4xl font-black" colors={['#ffd34d', '#ff2bd6', '#22d3ee', '#ffd34d']}>Admin panel</GradientText>
        </div>
      </div>
      <div className="glass flex gap-1 overflow-x-auto rounded-2xl p-1.5">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cn('relative flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors', isActive ? 'text-white' : 'text-white/50 hover:text-white')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="admin-tab" className="absolute inset-0 -z-10 rounded-xl bg-[linear-gradient(135deg,#ff2bd640,#8b5cf640)] ring-1 ring-white/15" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                {t.icon} {t.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<UsersTab />} />
        <Route path="bets" element={<BetsTab />} />
        <Route path="transactions" element={<TxTab />} />
        <Route path="settings" element={<SettingsTab />} />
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
    <motion.div initial={{ opacity: 0, y: 30, rotateX: 40 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 140, damping: 16 }} style={{ transformPerspective: 600 }}>
      <SpotlightCard className="!rounded-2xl !p-5 ring-1 ring-white/10" spotlightColor="rgba(139,92,246,.25)">
        <div className="text-[11px] font-bold uppercase tracking-widest text-white/40">{label}</div>
        <div className={cn('mt-1 font-mono text-2xl font-black', color)}>
          <CountUp to={value} decimals={decimals} separator="," duration={1.2} trigger="load" />
        </div>
        {sub && <div className="mt-1 text-xs text-white/40">{sub}</div>}
      </SpotlightCard>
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={0} label="House profit" value={s.profit} color={s.profit >= 0 ? 'text-win' : 'text-neon-red'} sub={`RTP ${(s.wagered ? (s.paid / s.wagered) * 100 : 0).toFixed(2)}%`} />
        <Kpi i={1} label="Total wagered" value={s.wagered} sub={`${s.bets.toLocaleString()} bets`} />
        <Kpi i={2} label="Users" value={s.users} decimals={0} sub={`${s.banned} banned`} />
        <Kpi i={3} label="Coins in circulation" value={s.circulating} color="text-neon-gold" />
        <Kpi i={4} label="24h wagered" value={s.today.wagered} sub={`${s.today.bets} bets`} />
        <Kpi i={5} label="24h profit" value={s.today.profit} color={s.today.profit >= 0 ? 'text-win' : 'text-neon-red'} />
        <Kpi i={6} label="24h players" value={s.today.players} decimals={0} />
        <Kpi i={7} label="Paid out" value={s.paid} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="glass rounded-3xl p-5">
          <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">Wagered & profit · 14 days</h3>
          <div className="h-72">
            <ResponsiveContainer>
              <AreaChart data={s.chart}>
                <defs>
                  <linearGradient id="gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.6} /><stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} /></linearGradient>
                  <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3dffa2" stopOpacity={0.6} /><stop offset="100%" stopColor="#3dffa2" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid stroke="#ffffff0a" vertical={false} />
                <XAxis dataKey="day" stroke="#ffffff40" fontSize={11} />
                <YAxis stroke="#ffffff40" fontSize={11} width={50} />
                <Tooltip {...tooltip} />
                <Area type="monotone" dataKey="wagered" stroke="#8b5cf6" strokeWidth={2} fill="url(#gw)" />
                <Area type="monotone" dataKey="profit" stroke="#3dffa2" strokeWidth={2} fill="url(#gp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="glass rounded-3xl p-5">
          <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">Profit by game</h3>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={s.perGame.slice(0, 12).map((g) => ({ ...g, name: gameLabel(g.game) }))}>
                <CartesianGrid stroke="#ffffff0a" vertical={false} />
                <XAxis dataKey="name" stroke="#ffffff40" fontSize={10} interval={0} angle={-25} textAnchor="end" height={60} />
                <YAxis stroke="#ffffff40" fontSize={11} width={50} />
                <Tooltip {...tooltip} cursor={{ fill: '#ffffff08' }} />
                <Bar dataKey="profit" fill="#ff2bd6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      <div className="glass overflow-hidden rounded-3xl">
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase tracking-wider text-white/40">
            <tr><th className="px-5 py-3">Game</th><th>Bets</th><th>Wagered</th><th>Paid</th><th>Profit</th><th className="pr-5">Real RTP</th></tr>
          </thead>
          <tbody>
            {s.perGame.map((g) => (
              <tr key={g.game} className="border-t border-white/[.04]">
                <td className="px-5 py-2.5">{gameEmoji(g.game)} {gameLabel(g.game)}</td>
                <td className="font-mono">{g.bets}</td>
                <td className="font-mono">{fmt(g.wagered)}</td>
                <td className="font-mono">{fmt(g.paid)}</td>
                <td className={cn('font-mono font-bold', g.profit >= 0 ? 'text-win' : 'text-neon-red')}>{fmt(g.profit)}</td>
                <td className="pr-5 font-mono text-white/60">{(g.rtp * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Users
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
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="flex h-11 flex-1 items-center gap-2 rounded-xl bg-ink-950/70 px-3 ring-1 ring-white/10 md:max-w-sm">
          <Search size={16} className="text-white/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search username…" className="w-full bg-transparent text-sm outline-none" />
        </div>
        <Segmented className="w-full md:w-[420px]" value={sort} onChange={setSort} options={[{ value: 'newest', label: 'Newest' }, { value: 'balance', label: 'Balance' }, { value: 'wagered', label: 'Wagered' }, { value: 'profit', label: 'Profit' }]} />
      </div>
      <div className="glass overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-[11px] uppercase tracking-wider text-white/40">
              <tr><th className="px-5 py-3">User</th><th>Balance</th><th>Wagered</th><th>Profit</th><th>Bets</th><th>Status</th><th className="pr-5" /></tr>
            </thead>
            <tbody>
              {users.map((u, i) => {
                const p = u.totalWon - u.totalWagered;
                return (
                  <motion.tr key={u.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 20) * 0.02 }} onClick={() => setSel(u.id)} className="cursor-pointer border-t border-white/[.04] transition-colors hover:bg-white/[.04]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-[linear-gradient(135deg,#8b5cf6,#22d3ee)] text-xs font-black uppercase">{u.username[0]}</span>
                        <div>
                          <div className="font-semibold">{u.username}</div>
                          <div className="text-xs text-white/40">#{u.id} · {timeAgo(u.createdAt)} ago</div>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono font-bold text-neon-gold">{fmt(u.balance)}</td>
                    <td className="font-mono">{fmt(u.totalWagered)}</td>
                    <td className={cn('font-mono', p >= 0 ? 'text-win' : 'text-neon-red')}>{fmt(p)}</td>
                    <td className="font-mono text-white/60">{u.betsCount}</td>
                    <td>
                      <div className="flex gap-1">
                        {u.role === 'admin' && <span className="rounded-full bg-neon-gold/20 px-2 py-0.5 text-[10px] font-bold uppercase text-neon-gold">admin</span>}
                        {u.banned && <span className="rounded-full bg-neon-red/20 px-2 py-0.5 text-[10px] font-bold uppercase text-neon-red">banned</span>}
                        {!u.banned && u.role !== 'admin' && <span className="rounded-full bg-win/15 px-2 py-0.5 text-[10px] font-bold uppercase text-win">active</span>}
                      </div>
                    </td>
                    <td className="pr-5 text-right text-xs font-semibold text-neon-violet">Manage →</td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
          {!users.length && <p className="py-10 text-center text-sm text-white/40">No users found.</p>}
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
  const applyBalance = async () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n < 0) return toast.error('Enter a positive amount');
    setBusy(true);
    try {
      await api(`/admin/users/${id}/balance`, { body: { amount: mode === 'remove' ? -n : n, mode: mode === 'set' ? 'set' : 'add', reason } });
      toast.success(mode === 'set' ? `Balance set to ${fmt(n)}` : `${mode === 'add' ? 'Added' : 'Removed'} ${fmt(n)} coins`);
      setReason('');
      await after();
    } finally {
      setBusy(false);
    }
  };
  return (
    <AnimatePresence>
      {id && (
        <motion.div className="fixed inset-0 z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" onClick={onClose} />
          <motion.aside
            initial={{ x: '100%', rotateY: -20 }}
            animate={{ x: 0, rotateY: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 220, damping: 28 }}
            style={{ transformPerspective: 1200, transformOrigin: 'right' }}
            className="glass-strong absolute inset-y-0 right-0 w-full max-w-lg overflow-y-auto p-6"
            data-lenis-prevent
          >
            <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white"><X size={18} /></button>
            {!d ? (
              <div className="py-20 text-center text-white/40">Loading…</div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[linear-gradient(135deg,#ff2bd6,#8b5cf6)] font-display text-2xl font-black uppercase">{d.user.username[0]}</span>
                  <div>
                    <div className="font-display text-2xl font-black">{d.user.username}</div>
                    <div className="text-xs text-white/40">ID #{d.user.id} · nonce {d.user.nonce} · joined {new Date(d.user.createdAt).toLocaleDateString()}</div>
                  </div>
                </div>
                <div className="rounded-2xl bg-[linear-gradient(135deg,#ffd34d22,#f59e0b11)] p-4 ring-1 ring-neon-gold/30">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-white/50">Balance</div>
                  <div className="flex items-center gap-2 font-mono text-3xl font-black text-neon-gold"><CoinIcon className="h-7 w-7 text-xs" /> {fmt(d.user.balance)}</div>
                </div>

                <div className="space-y-3 rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/10">
                  <div className="font-display text-sm font-bold uppercase tracking-widest">Adjust coins</div>
                  <Segmented value={mode} onChange={setMode} options={[{ value: 'add', label: <span className="flex items-center justify-center gap-1"><Plus size={14} /> Add</span> }, { value: 'remove', label: <span className="flex items-center justify-center gap-1"><Minus size={14} /> Remove</span> }, { value: 'set', label: <span className="flex items-center justify-center gap-1"><Equal size={14} /> Set</span> }]} />
                  <input className={input} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" />
                  <div className="grid grid-cols-5 gap-1.5">
                    {[100, 500, 1000, 10000, 100000].map((v) => (
                      <button key={v} onClick={() => setAmount(String(v))} className="h-8 rounded-lg bg-white/5 text-xs font-bold text-white/70 ring-1 ring-white/10 hover:bg-white/10">{v >= 1000 ? `${v / 1000}k` : v}</button>
                    ))}
                  </div>
                  <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" />
                  <Button variant={mode === 'remove' ? 'danger' : 'gold'} className="w-full" loading={busy} onClick={applyBalance}>
                    {mode === 'add' ? 'Add coins' : mode === 'remove' ? 'Remove coins' : 'Set balance'}
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button variant={d.user.banned ? 'win' : 'danger'} size="sm" disabled={d.user.id === me?.id} onClick={async () => { await api(`/admin/users/${id}/ban`, { body: { banned: !d.user.banned } }); toast.success(d.user.banned ? 'User unbanned' : 'User banned'); after(); }}>
                    <Ban size={14} /> {d.user.banned ? 'Unban' : 'Ban'}
                  </Button>
                  <Button variant="glass" size="sm" disabled={d.user.id === me?.id} onClick={async () => { await api(`/admin/users/${id}/role`, { body: { role: d.user.role === 'admin' ? 'user' : 'admin' } }); toast.success('Role updated'); after(); }}>
                    <ShieldCheck size={14} /> {d.user.role === 'admin' ? 'Make user' : 'Make admin'}
                  </Button>
                </div>
                <div className="flex gap-2">
                  <input className={input} type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password for user" />
                  <Button variant="glass" size="sm" className="h-11 shrink-0" onClick={async () => { await api(`/admin/users/${id}/password`, { body: { password: pw } }); setPw(''); toast.success('Password reset'); }}>
                    <KeyRound size={14} /> Reset
                  </Button>
                </div>

                <div>
                  <div className="mb-2 font-display text-sm font-bold uppercase tracking-widest">Recent bets</div>
                  <div className="space-y-1">
                    {d.bets.slice(0, 15).map((b) => (
                      <div key={b.id} className="flex items-center gap-2 rounded-lg bg-white/[.03] px-3 py-1.5 text-xs">
                        <span>{gameEmoji(b.game)}</span>
                        <span className="flex-1 truncate">{gameLabel(b.game)}</span>
                        <span className="font-mono text-white/50">{fmt(b.amount)}</span>
                        <span className={cn('w-16 text-right font-mono', b.payout > b.amount ? 'text-win' : 'text-white/40')}>{fmtMult(b.multiplier)}</span>
                        <span className="w-10 text-right text-white/30">{timeAgo(b.created_at)}</span>
                      </div>
                    ))}
                    {!d.bets.length && <p className="text-xs text-white/40">No bets.</p>}
                  </div>
                </div>
                <div>
                  <div className="mb-2 font-display text-sm font-bold uppercase tracking-widest">Coin history</div>
                  <div className="space-y-1">
                    {d.transactions.map((t) => (
                      <div key={t.id} className="flex items-center gap-2 rounded-lg bg-white/[.03] px-3 py-1.5 text-xs">
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase">{t.kind}</span>
                        <span className="flex-1 truncate text-white/50">{t.reason ?? ''}{t.admin ? ` · by ${t.admin}` : ''}</span>
                        <span className={cn('font-mono font-bold', t.amount >= 0 ? 'text-win' : 'text-neon-red')}>{t.amount >= 0 ? '+' : ''}{fmt(t.amount)}</span>
                      </div>
                    ))}
                    {!d.transactions.length && <p className="text-xs text-white/40">No adjustments yet.</p>}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full !text-neon-red"
                  disabled={d.user.id === me?.id}
                  onClick={async () => {
                    if (!confirm(`Delete ${d.user.username}? This removes all their bets too.`)) return;
                    await api(`/admin/users/${id}`, { method: 'DELETE' });
                    toast.success('User deleted');
                    onChange();
                    onClose();
                  }}
                >
                  <Trash2 size={14} /> Delete user
                </Button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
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
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input className={cn(input, 'md:max-w-xs')} placeholder="Filter by user…" value={userQ} onChange={(e) => setUserQ(e.target.value)} />
        <select className={cn(input, 'md:max-w-xs')} value={game} onChange={(e) => setGame(e.target.value)}>
          <option value="">All games</option>
          {ORIGINALS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </div>
      <div className="glass overflow-hidden rounded-3xl">
        <div className="max-h-[70vh] overflow-auto" data-lenis-prevent>
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sticky top-0 bg-ink-900/95 text-left text-[11px] uppercase tracking-wider text-white/40">
              <tr><th className="px-5 py-3">#</th><th>User</th><th>Game</th><th>Bet</th><th>Multi</th><th>Payout</th><th className="pr-5 text-right">When</th></tr>
            </thead>
            <tbody>
              {bets.map((b) => (
                <tr key={b.id} className="border-t border-white/[.04]">
                  <td className="px-5 py-2 font-mono text-white/30">{b.id}</td>
                  <td className="font-semibold">{b.username}</td>
                  <td>{gameEmoji(b.game)} {gameLabel(b.game)}</td>
                  <td className="font-mono">{fmt(b.amount)}</td>
                  <td className={cn('font-mono', b.payout > b.amount ? 'text-win' : 'text-white/40')}>{fmtMult(b.multiplier)}</td>
                  <td className={cn('font-mono font-bold', b.payout > b.amount ? 'text-win' : 'text-white/40')}>{fmt(b.payout)}</td>
                  <td className="pr-5 text-right text-white/40">{timeAgo(b.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
    <div className="glass overflow-hidden rounded-3xl">
      <div className="max-h-[70vh] overflow-auto" data-lenis-prevent>
        <table className="w-full min-w-[640px] text-sm">
          <thead className="sticky top-0 bg-ink-900/95 text-left text-[11px] uppercase tracking-wider text-white/40">
            <tr><th className="px-5 py-3">User</th><th>Type</th><th>Amount</th><th>Reason</th><th>By</th><th className="pr-5 text-right">When</th></tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-white/[.04]">
                <td className="px-5 py-2 font-semibold">{t.username}</td>
                <td><span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase">{t.kind}</span></td>
                <td className={cn('font-mono font-bold', t.amount >= 0 ? 'text-win' : 'text-neon-red')}>{t.amount >= 0 ? '+' : ''}{fmt(t.amount)}</td>
                <td className="text-white/60">{t.reason ?? '—'}</td>
                <td className="text-white/60">{t.admin ?? 'system'}</td>
                <td className="pr-5 text-right text-white/40">{timeAgo(t.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="py-10 text-center text-sm text-white/40">No transactions yet.</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Settings
type SiteSettings = { startingBalance: number; dailyBonus: number; minBet: number; maxBet: number; announcement: string; disabledGames: string[] };

function SettingsTab() {
  const [s, setS] = useState<SiteSettings | null>(null);
  const [give, setGive] = useState({ amount: '100', reason: 'Community giveaway' });
  const loadConfig = useStore((st) => st.loadConfig);
  useEffect(() => {
    api<SiteSettings>('/admin/settings').then(setS);
  }, []);
  if (!s) return null;
  const save = async (patch: Partial<SiteSettings>) => {
    const r = await api<SiteSettings>('/admin/settings', { method: 'PUT', body: { ...s, ...patch } });
    setS(r);
    loadConfig();
    toast.success('Settings saved');
  };
  const toggleGame = (g: string) => {
    const next = s.disabledGames.includes(g) ? s.disabledGames.filter((x) => x !== g) : [...s.disabledGames, g];
    save({ disabledGames: next });
  };
  const num = (k: keyof SiteSettings, label: string) => (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/45">{label}</span>
      <input className={input} inputMode="decimal" value={String(s[k])} onChange={(e) => setS({ ...s, [k]: e.target.value as never })} />
    </label>
  );
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="glass space-y-4 rounded-3xl p-5">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest">Economy</h3>
        <div className="grid grid-cols-2 gap-3">
          {num('startingBalance', 'Starting balance')}
          {num('dailyBonus', 'Daily bonus')}
          {num('minBet', 'Min bet')}
          {num('maxBet', 'Max bet')}
        </div>
        <Button className="w-full" onClick={() => save({})}>Save economy</Button>
      </div>
      <div className="glass space-y-4 rounded-3xl p-5">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest">Announcement banner</h3>
        <textarea className={cn(input, 'h-24 py-3')} value={s.announcement} onChange={(e) => setS({ ...s, announcement: e.target.value })} placeholder="Shown as a scrolling banner to everyone (leave empty to hide)" />
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => save({ announcement: s.announcement })}>Publish</Button>
          <Button variant="ghost" onClick={() => save({ announcement: '' })}>Clear</Button>
        </div>
      </div>
      <div className="glass space-y-4 rounded-3xl p-5">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest">Games on / off</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[...ORIGINALS.map((g) => ({ id: g.id, name: g.name, e: g.emoji })), { id: 'slots', name: 'All slots', e: '🎰' }].map((g) => {
            const off = s.disabledGames.includes(g.id);
            return (
              <motion.button whileTap={{ scale: 0.95 }} key={g.id} onClick={() => toggleGame(g.id)} className={cn('flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ring-1 transition', off ? 'bg-neon-red/10 text-white/40 ring-neon-red/30 line-through' : 'bg-win/10 ring-win/30')}>
                <span>{g.e}</span> <span className="flex-1 truncate">{g.name}</span>
                <span className={cn('h-2 w-2 rounded-full', off ? 'bg-neon-red' : 'bg-win shadow-[0_0_8px_#3dffa2]')} />
              </motion.button>
            );
          })}
        </div>
      </div>
      <div className="glass space-y-4 rounded-3xl p-5">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-widest"><Gift size={16} className="text-neon-gold" /> Giveaway to everyone</h3>
        <p className="text-sm text-white/50">Adds coins to every non-banned account and pops a toast for everyone online.</p>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <input className={input} value={give.amount} onChange={(e) => setGive({ ...give, amount: e.target.value })} placeholder="Amount" />
          <input className={input} value={give.reason} onChange={(e) => setGive({ ...give, reason: e.target.value })} placeholder="Reason" />
        </div>
        <Button variant="gold" className="w-full" onClick={async () => { const r = await api('/admin/giveaway', { body: { amount: Number(give.amount), reason: give.reason } }); toast.success(`Sent to ${r.users} users 🎁`); }}>
          Send giveaway
        </Button>
      </div>
    </div>
  );
}
