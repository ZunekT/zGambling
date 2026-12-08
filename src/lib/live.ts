import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { toast } from 'sonner';
import { useStore } from './store';

export type LiveBet = { id: number; user: string; game: string; amount: number; multiplier: number; payout: number; time: number };

type LiveState = { bets: LiveBet[]; online: number; connected: boolean };
export const useLive = create<LiveState>(() => ({ bets: [], online: 0, connected: false }));

let started = false;
export function startLive() {
  if (started) return;
  started = true;
  const connect = () => {
    const es = new EventSource('/api/live');
    es.addEventListener('init', (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      useLive.setState({ bets: d.bets, online: d.online, connected: true });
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
      setTimeout(connect, 4000);
    };
  };
  connect();
}

export function useNow(interval = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}
