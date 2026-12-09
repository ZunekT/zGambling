import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { setChatOpen, useChat, useLive, useNow, useRain, type ChatMsg, type Rain } from '@/lib/live';
import { useStore, type User } from '@/lib/store';
import { useRanks } from '@/lib/vip';
import { RankEmblem } from '../vip/RankEmblem';
import { openProfile } from '../vip/ProfileModal';
import { cn, timeAgo } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { Icon } from '../ui/Icons';

const levelTone = (l: number) => (l >= 50 ? '#ff4d2d' : l >= 35 ? '#e6c27a' : l >= 20 ? '#b9d6ff' : l >= 10 ? '#d4ff3a' : 'rgba(236,232,223,.55)');

/** Splits a message into text and @mentions; a mention of the reader is highlighted. */
function Text({ text, me }: { text: string; me?: string }) {
  const parts = text.split(/(@[A-Za-z0-9_]{3,20})/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('@') ? (
          <button key={i} onClick={() => openProfile(p.slice(1))} className={cn('font-semibold', me && p.slice(1).toLowerCase() === me.toLowerCase() ? 'rounded-[2px] bg-acid px-0.5 text-ink-0' : 'text-acid hover:underline')}>
            {p}
          </button>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

function Line({ m, admin, onDelete, me, rankColor }: { m: ChatMsg; admin: boolean; onDelete: (id: number) => void; me?: string; rankColor: (k?: string | null) => string | null }) {
  if (m.kind === 'system')
    return (
      <motion.li layout initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="group relative my-2 border-l-2 border-acid bg-acid/[.06] px-3 py-2">
        <div className="label flex justify-between text-acid/80">
          <span>House</span>
          <span className="text-paper/30">{timeAgo(m.time)}</span>
        </div>
        <p className="mt-0.5 text-[13px] leading-snug text-paper/85">{m.text}</p>
        {admin && <DeleteBtn onClick={() => onDelete(m.id)} />}
      </motion.li>
    );
  const color = rankColor(m.rank);
  const mentioned = !!me && m.user !== me && new RegExp(`@${me}\\b`, 'i').test(m.text);
  return (
    <motion.li layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={cn('group relative flex gap-2.5 rounded-[2px] px-2 py-1.5 transition-colors hover:bg-paper/[.03]', mentioned && 'bg-acid/[.07] shadow-[inset_2px_0_0_#d4ff3a]')}>
      <button onClick={() => openProfile(m.user)} className="mt-0.5 shrink-0" title={`Level ${m.level}`}>
        {m.rank && color ? (
          <RankEmblem rank={m.rank} color={color} size={22} />
        ) : (
          <span className="num grid h-5 min-w-5 place-items-center rounded-[2px] border px-1 text-[10px] font-bold" style={{ borderColor: levelTone(m.level), color: levelTone(m.level) }}>
            {m.level}
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <button onClick={() => openProfile(m.user)} className={cn('truncate text-[13px] font-semibold hover:underline', m.role === 'admin' ? 'text-gold' : 'text-paper')}>{m.user}</button>
          {m.role === 'admin' && <span className="label rounded-[2px] bg-gold px-1 text-[9px] font-bold text-ink-0">Staff</span>}
          <span className="num text-[10px]" style={{ color: levelTone(m.level) }}>{m.level}</span>
          <span className="label ml-auto shrink-0 text-paper/25">{timeAgo(m.time)}</span>
        </div>
        <p className="break-words text-[13px] leading-snug text-paper/75"><Text text={m.text} me={me} /></p>
      </div>
      {admin && <DeleteBtn onClick={() => onDelete(m.id)} />}
    </motion.li>
  );
}

function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} title="Delete message" className="absolute right-1 top-1 hidden h-6 w-6 place-items-center rounded-[2px] bg-ember text-ink-0 group-hover:grid">
      <Icon.close size={12} />
    </button>
  );
}

/** Falling drops behind the rain card. */
function Drops() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 16 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute top-0 h-3 w-px bg-gradient-to-b from-transparent to-[#7fd6ff]"
          style={{ left: `${(i * 37) % 100}%` }}
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 120, opacity: [0, 1, 0] }}
          transition={{ duration: 0.9 + (i % 4) * 0.2, repeat: Infinity, delay: (i * 0.13) % 1, ease: 'linear' }}
        />
      ))}
    </div>
  );
}

function RainCard() {
  const { rain, joinedId, last } = useRain();
  const user = useStore((s) => s.user);
  const openAuth = useStore((s) => s.openAuth);
  const now = useNow(250);
  const [busy, setBusy] = useState(false);
  const [showLast, setShowLast] = useState(false);
  useEffect(() => {
    if (!last) return;
    setShowLast(true);
    const t = setTimeout(() => setShowLast(false), 9000);
    return () => clearTimeout(t);
  }, [last]);
  if (!rain) {
    if (!showLast || !last || !last.count) return null;
    return (
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mx-2 mt-2 rounded-[3px] border border-[#7fd6ff]/30 bg-[#7fd6ff]/[.06] px-3 py-2">
        <div className="label text-[#7fd6ff]">Rain over</div>
        <p className="mt-0.5 text-[12px] text-paper/70">
          {last.count} caught <span className="num font-semibold text-paper">{last.each.toLocaleString('en-US')}</span> each · {last.names.slice(0, 6).join(', ')}
          {last.names.length > 6 && ` +${last.count - 6}`}
        </p>
      </motion.div>
    );
  }
  const left = Math.max(0, rain.endsAt - now);
  const joined = joinedId === rain.id;
  const mine = user?.username === rain.by;
  const join = async () => {
    if (!user) return openAuth('login');
    setBusy(true);
    try {
      const r = await api<Rain>('/rain/join', { body: {} });
      useRain.setState({ rain: r, joinedId: rain.id });
      sfx.coin();
    } finally {
      setBusy(false);
    }
  };
  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="relative mx-2 mt-2 overflow-hidden rounded-[3px] border border-[#7fd6ff]/40 bg-gradient-to-br from-[#7fd6ff]/15 to-ink-1 p-3">
      <Drops />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <div className="label flex items-center gap-1.5 text-[#7fd6ff]"><Icon.rain size={13} /> Rain by {rain.by}</div>
          <div className="display mt-1 text-3xl leading-none text-paper">{rain.amount.toLocaleString('en-US')}</div>
          <div className="label mt-1 text-paper/45">{rain.joined} caught so far · split evenly</div>
        </div>
        <div className="text-right">
          <div className="num text-lg font-semibold text-paper">{Math.ceil(left / 1000)}s</div>
          <svg viewBox="0 0 36 36" className="ml-auto mt-1 h-7 w-7 -rotate-90">
            <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(236,232,223,.12)" strokeWidth="3" />
            <circle cx="18" cy="18" r="15" fill="none" stroke="#7fd6ff" strokeWidth="3" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - Math.min(1, left / 60000)} />
          </svg>
        </div>
      </div>
      <button
        disabled={busy || joined || mine}
        onClick={join}
        className={cn('label relative mt-3 h-9 w-full rounded-[2px] font-bold transition', joined ? 'bg-paper/10 text-[#7fd6ff]' : mine ? 'bg-paper/5 text-paper/40' : 'bg-[#7fd6ff] text-ink-0 hover:bg-paper')}
      >
        {joined ? '✓ You are in — wait for the split' : mine ? 'Your rain is falling' : 'Catch the rain'}
      </button>
    </motion.div>
  );
}

type Tool = 'rain' | 'tip' | null;

function Tools({ tool, setTool, prefillTip }: { tool: Tool; setTool: (t: Tool) => void; prefillTip: string }) {
  const features = useStore((s) => s.config?.features);
  const setUser = useStore((s) => s.setUser);
  const [amount, setAmount] = useState('100');
  const [secs, setSecs] = useState(60);
  const [to, setTo] = useState(prefillTip);
  const [busy, setBusy] = useState(false);
  useEffect(() => setTo(prefillTip), [prefillTip]);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      setTool(null);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AnimatePresence initial={false}>
      {tool && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tool === 'rain')
                run(async () => {
                  const r = await api<{ user: User }>('/rain', { body: { amount: Number(amount), seconds: secs } });
                  setUser(r.user);
                  sfx.coin();
                });
              else
                run(async () => {
                  const r = await api<{ user: User; amount: number; to: string }>('/tips', { body: { to: to.replace(/^@/, ''), amount: Number(amount) } });
                  setUser(r.user);
                  sfx.coin();
                  toast(`Tipped ${r.to} ${r.amount.toLocaleString('en-US')} coins`, { className: 'zg-toast' });
                });
            }}
            className="mb-2 rounded-[3px] border border-paper/12 bg-ink-1 p-2.5"
          >
            <div className="label mb-2 flex items-center justify-between text-paper/45">
              <span>{tool === 'rain' ? 'Make it rain · split between everyone who catches it' : 'Send a tip'}</span>
              <button type="button" onClick={() => setTool(null)} className="text-paper/40 hover:text-paper"><Icon.close size={12} /></button>
            </div>
            <div className="flex gap-2">
              {tool === 'tip' && (
                <input value={to} onChange={(e) => setTo(e.target.value.slice(0, 21))} placeholder="Player" className="h-9 min-w-0 flex-1 rounded-[2px] border border-paper/12 bg-ink-0 px-2 text-sm outline-none focus:border-acid" />
              )}
              <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="Coins" className="num h-9 w-24 min-w-0 flex-1 rounded-[2px] border border-paper/12 bg-ink-0 px-2 text-sm outline-none focus:border-acid" />
              {tool === 'rain' && (
                <select value={secs} onChange={(e) => setSecs(Number(e.target.value))} className="num h-9 rounded-[2px] border border-paper/12 bg-ink-0 px-1.5 text-xs outline-none">
                  {[30, 60, 120].map((x) => <option key={x} value={x}>{x}s</option>)}
                </select>
              )}
              <button disabled={busy || !Number(amount) || (tool === 'tip' && !to.trim())} className={cn('label h-9 shrink-0 rounded-[2px] px-3 font-bold text-ink-0 transition disabled:opacity-30', tool === 'rain' ? 'bg-[#7fd6ff]' : 'bg-acid')}>
                {tool === 'rain' ? 'Rain' : 'Tip'}
              </button>
            </div>
            {tool === 'rain' && features?.rain === false && <p className="label mt-2 text-ember">Rain is switched off by the house.</p>}
            {tool === 'tip' && features?.tips === false && <p className="label mt-2 text-ember">Tips are switched off by the house.</p>}
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const HELP = '/tip <player> <coins> · /rain <coins> [seconds] · @name mentions a player';

export function ChatDrawer() {
  const { msgs, open } = useChat();
  const online = useLive((s) => s.online);
  const user = useStore((s) => s.user);
  const enabled = useStore((s) => s.config?.chatEnabled ?? true);
  const openAuth = useStore((s) => s.openAuth);
  useNow(15000);
  const ranks = useRanks();
  const rankColor = (k?: string | null) => (k ? ranks?.find((r) => r.key === k)?.color ?? null : null);
  const [tool, setTool] = useState<Tool>(null);
  const [tipTo, setTipTo] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const admin = user?.role === 'admin';
  const now = Date.now();
  const mutedFor = user?.mutedUntil && user.mutedUntil > now ? Math.ceil((user.mutedUntil - now) / 60000) : 0;

  useLayoutEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs, open]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setChatOpen(false);
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open]);

  const command = async (t: string) => {
    const [cmd, ...args] = t.slice(1).split(/\s+/);
    const setUser = useStore.getState().setUser;
    if (cmd === 'tip') {
      const [to, amt] = args;
      if (!to || !Number(amt)) return toast(HELP, { className: 'zg-toast' });
      const r = await api<{ user: User; amount: number; to: string }>('/tips', { body: { to: to.replace(/^@/, ''), amount: Number(amt) } });
      setUser(r.user);
      sfx.coin();
      toast(`Tipped ${r.to} ${r.amount.toLocaleString('en-US')} coins`, { className: 'zg-toast' });
    } else if (cmd === 'rain') {
      const [amt, secs] = args;
      if (!Number(amt)) return toast(HELP, { className: 'zg-toast' });
      const r = await api<{ user: User }>('/rain', { body: { amount: Number(amt), seconds: Number(secs) || 60 } });
      setUser(r.user);
      sfx.coin();
    } else toast(HELP, { className: 'zg-toast', duration: 7000 });
  };

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      if (t.startsWith('/')) {
        await command(t);
        setText('');
        return;
      }
      await api('/chat', { body: { text: t } });
      setText('');
      stick.current = true;
      sfx.click();
    } catch {
      useStore.getState().refresh().catch(() => {}); // picks up a fresh mute, if that was the reason
    } finally {
      setBusy(false);
    }
  };
  const del = (id: number) => api(`/chat/${id}`, { method: 'DELETE' }).catch(() => {});

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 320, damping: 36 }}
          className="fixed bottom-0 right-0 top-14 z-[58] flex w-full flex-col border-l border-paper/12 bg-ink-0/95 backdrop-blur-xl sm:w-[380px] md:top-16"
          data-lenis-prevent
        >
          <div className="flex items-center justify-between border-b border-paper/10 px-4 py-3">
            <div>
              <div className="label text-paper/40">(Chat) Floor talk</div>
              <div className="label mt-0.5 flex items-center gap-2 text-paper/60">
                <span className="h-1.5 w-1.5 animate-blink rounded-full bg-acid" /> {online} online
              </div>
            </div>
            <div className="flex items-center gap-1">
              {admin && (
                <button onClick={() => confirm('Clear the whole chat?') && api('/chat/clear', { body: {} })} className="label h-8 rounded-[2px] px-2 text-ember transition hover:bg-ember hover:text-ink-0">
                  Clear
                </button>
              )}
              <button onClick={() => setChatOpen(false)} className="grid h-8 w-8 place-items-center rounded-[2px] text-paper/60 transition hover:bg-paper hover:text-ink-0" aria-label="Close chat">
                <Icon.close size={16} />
              </button>
            </div>
          </div>
          <RainCard />
          <div
            ref={list}
            onScroll={(e) => {
              const el = e.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            }}
            className="flex-1 overflow-y-auto overscroll-contain px-2 py-2"
          >
            {msgs.length === 0 && <p className="label py-16 text-center text-paper/30">Quiet floor. Say something.</p>}
            <ul>
              <AnimatePresence initial={false}>
                {msgs.map((m) => (
                  <Line key={m.id} m={m} admin={admin} onDelete={del} me={user?.username} rankColor={rankColor} />
                ))}
              </AnimatePresence>
            </ul>
          </div>
          <div className="border-t border-paper/10 p-3">
            {user && enabled && !mutedFor && <Tools tool={tool} setTool={setTool} prefillTip={tipTo} />}
            {!user ? (
              <button onClick={() => openAuth('login')} className="label h-11 w-full rounded-[3px] border border-paper/15 text-paper/70 transition hover:border-acid hover:text-acid">
                Log in to chat
              </button>
            ) : !enabled ? (
              <div className="label grid h-11 place-items-center rounded-[3px] border border-paper/10 text-paper/40">Chat is closed by the house</div>
            ) : mutedFor ? (
              <div className="label grid h-11 place-items-center rounded-[3px] border border-ember/40 text-ember">Muted · {mutedFor} min left</div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex h-11 items-center gap-2 rounded-[3px] border border-paper/15 bg-ink-1 pl-1 pr-1 focus-within:border-acid"
              >
                <button type="button" onClick={() => setTool(tool === 'rain' ? null : 'rain')} title="Make it rain" className={cn('grid h-9 w-8 shrink-0 place-items-center rounded-[2px] transition', tool === 'rain' ? 'bg-[#7fd6ff] text-ink-0' : 'text-paper/45 hover:text-[#7fd6ff]')}>
                  <Icon.rain size={16} />
                </button>
                <button type="button" onClick={() => { setTipTo(''); setTool(tool === 'tip' ? null : 'tip'); }} title="Tip a player" className={cn('grid h-9 w-8 shrink-0 place-items-center rounded-[2px] transition', tool === 'tip' ? 'bg-acid text-ink-0' : 'text-paper/45 hover:text-acid')}>
                  <Icon.gift size={16} />
                </button>
                <input value={text} onChange={(e) => setText(e.target.value.slice(0, 240))} placeholder="Message the floor · /help" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-paper/30" />
                <span className={cn('num text-[10px]', text.length > 200 ? 'text-ember' : 'text-paper/25')}>{240 - text.length}</span>
                <button type="submit" disabled={!text.trim() || busy} className="grid h-9 w-9 place-items-center rounded-[2px] bg-acid text-ink-0 transition disabled:opacity-30" aria-label="Send">
                  <Icon.send size={16} />
                </button>
              </form>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function ChatToggle() {
  const { open, unread } = useChat();
  const enabled = useStore((s) => s.config?.chatEnabled ?? true);
  if (!enabled && !open) return null;
  return (
    <button
      onClick={() => {
        sfx.click();
        setChatOpen(!open);
      }}
      className={cn('relative grid h-9 w-9 place-items-center rounded-[3px] border transition', open ? 'border-acid bg-acid text-ink-0' : 'border-paper/10 text-paper/60 hover:text-paper')}
      aria-label="Chat"
    >
      <Icon.chat size={16} />
      <AnimatePresence>
        {unread > 0 && !open && (
          <motion.span key={unread} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="num absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[9px] font-bold text-ink-0">
            {unread > 9 ? '9+' : unread}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
