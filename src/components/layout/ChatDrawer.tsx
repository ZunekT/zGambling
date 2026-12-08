import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '@/lib/api';
import { setChatOpen, useChat, useLive, useNow, type ChatMsg } from '@/lib/live';
import { useStore } from '@/lib/store';
import { cn, timeAgo } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { Icon } from '../ui/Icons';

const levelTone = (l: number) => (l >= 50 ? '#ff4d2d' : l >= 35 ? '#e6c27a' : l >= 20 ? '#b9d6ff' : l >= 10 ? '#d4ff3a' : 'rgba(236,232,223,.55)');

function Line({ m, admin, onDelete, now }: { m: ChatMsg; admin: boolean; onDelete: (id: number) => void; now: number }) {
  void now;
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
  return (
    <motion.li layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="group relative flex gap-2.5 rounded-[2px] px-2 py-1.5 transition-colors hover:bg-paper/[.03]">
      <span className="num mt-0.5 grid h-5 min-w-5 shrink-0 place-items-center rounded-[2px] border px-1 text-[10px] font-bold" style={{ borderColor: levelTone(m.level), color: levelTone(m.level) }} title={`Level ${m.level}`}>
        {m.level}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className={cn('truncate text-[13px] font-semibold', m.role === 'admin' ? 'text-gold' : 'text-paper')}>{m.user}</span>
          {m.role === 'admin' && <span className="label rounded-[2px] bg-gold px-1 text-[9px] font-bold text-ink-0">Staff</span>}
          <span className="label ml-auto shrink-0 text-paper/25">{timeAgo(m.time)}</span>
        </div>
        <p className="break-words text-[13px] leading-snug text-paper/75">{m.text}</p>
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

export function ChatDrawer() {
  const { msgs, open } = useChat();
  const online = useLive((s) => s.online);
  const user = useStore((s) => s.user);
  const enabled = useStore((s) => s.config?.chatEnabled ?? true);
  const openAuth = useStore((s) => s.openAuth);
  const now = useNow(15000);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const admin = user?.role === 'admin';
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

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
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
                  <Line key={m.id} m={m} admin={admin} onDelete={del} now={now} />
                ))}
              </AnimatePresence>
            </ul>
          </div>
          <div className="border-t border-paper/10 p-3">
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
                className="flex h-11 items-center gap-2 rounded-[3px] border border-paper/15 bg-ink-1 pl-3 pr-1 focus-within:border-acid"
              >
                <input value={text} onChange={(e) => setText(e.target.value.slice(0, 240))} placeholder="Message the floor" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-paper/30" />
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
