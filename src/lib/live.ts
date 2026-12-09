import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { toast } from 'sonner';
import { useStore } from './store';
import { tokenStore } from './api';
import { useNotes, type Note } from './notifications';
import { emit } from './events';

export type LiveBet = { id: number; user: string; game: string; amount: number; multiplier: number; payout: number; time: number };

type LiveState = { bets: LiveBet[]; online: number; connected: boolean };
export const useLive = create<LiveState>(() => ({ bets: [], online: 0, connected: false }));

export type ChatMsg = { id: number; user: string; role: string; level: number; rank?: string | null; kind: 'msg' | 'system'; text: string; time: number };
type ChatState = { msgs: ChatMsg[]; open: boolean; unread: number };
export const useChat = create<ChatState>(() => ({ msgs: [], open: false, unread: 0 }));
export const setChatOpen = (open: boolean) => useChat.setState(open ? { open, unread: 0 } : { open });

export type Rain = { id: number; amount: number; by: string; endsAt: number; joined: number };
type RainState = { rain: Rain | null; joinedId: number | null; last: { id: number; count: number; each: number; names: string[] } | null };
export const useRain = create<RainState>(() => ({ rain: null, joinedId: null, last: null }));
export const useJackpot = create<{ amount: number; last: { user: string; game: string; amount: number; time: number } | null }>(() => ({ amount: 0, last: null }));

let current: EventSource | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;
let started = false;
/** (Re)connects the live stream; the token lets the server push per-user events (notifications). */
export function restartLive() {
  if (!started) return;
  current?.close();
  if (retry) clearTimeout(retry);
  connect();
}
export function startLive() {
  if (started) return;
  started = true;
  connect();
}
function connect() {
  {
    const token = tokenStore.get();
    const es = new EventSource(`/api/live${token ? `?token=${encodeURIComponent(token)}` : ''}`);
    current = es;
    es.addEventListener('init', (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      useLive.setState({ bets: d.bets, online: d.online, connected: true });
      if (Array.isArray(d.chat)) useChat.setState({ msgs: d.chat });
      if (typeof d.jackpot === 'number') useJackpot.setState({ amount: d.jackpot });
      useRain.setState({ rain: d.rain ?? null });
    });
    es.addEventListener('notify', (e) => useNotes.getState().push(JSON.parse((e as MessageEvent).data) as Note));
    es.addEventListener('jackpot', (e) => useJackpot.setState({ amount: JSON.parse((e as MessageEvent).data).amount }));
    es.addEventListener('jackpot_win', (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      useJackpot.setState({ last: { ...d, time: Date.now() } });
      emit('jackpot', { ...d, mine: d.user === useStore.getState().user?.username });
      if (d.user === useStore.getState().user?.username) useStore.getState().refresh().catch(() => {});
    });
    es.addEventListener('rain', (e) => {
      const r = JSON.parse((e as MessageEvent).data) as Rain | null;
      useRain.setState((s) => ({ rain: r, joinedId: r && s.joinedId === r.id ? s.joinedId : r ? s.joinedId : null }));
    });
    es.addEventListener('rain_end', (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      const mine = useRain.getState().joinedId === d.id;
      useRain.setState({ rain: null, joinedId: null, last: d });
      if (mine && d.each > 0) {
        toast.success(`You caught ${d.each} coins of rain`, { className: 'zg-toast' });
        useStore.getState().refresh().catch(() => {});
      }
    });
    es.addEventListener('chat', (e) => {
      const m = JSON.parse((e as MessageEvent).data) as ChatMsg;
      useChat.setState((s) => ({
        msgs: [...s.msgs.filter((x) => x.id !== m.id), m].slice(-120),
        unread: s.open ? 0 : Math.min(99, s.unread + 1),
      }));
    });
    es.addEventListener('chat_delete', (e) => {
      const { id } = JSON.parse((e as MessageEvent).data);
      useChat.setState((s) => ({ msgs: s.msgs.filter((m) => m.id !== id) }));
    });
    es.addEventListener('chat_clear', () => useChat.setState({ msgs: [], unread: 0 }));
    es.addEventListener('config', (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      const c = useStore.getState().config;
      if (c) useStore.setState({ config: { ...c, ...d } });
    });
    es.addEventListener('bet', (e) => {
      const b = JSON.parse((e as MessageEvent).data) as LiveBet;
      useLive.setState((s) => ({ bets: [b, ...s.bets].slice(0, 40) }));
    });
    es.addEventListener('online', (e) => useLive.setState({ online: JSON.parse((e as MessageEvent).data).online }));
    es.addEventListener('announcement', (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      if (d.kind === 'giveaway') {
        toast.success(d.text, { duration: 8000 });
        useStore.getState().refresh();
      } else useStore.getState().setAnnouncement(d.text);
    });
    es.onerror = () => {
      useLive.setState({ connected: false });
      es.close();
      if (current === es) retry = setTimeout(connect, 4000);
    };
  }
}

export function useNow(interval = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}
