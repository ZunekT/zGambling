import { create } from 'zustand';
import { toast } from 'sonner';
import { useSession } from './session';
import { api, tokenStore, setUnauthorizedHandler, setBetHandler } from './api';
import { emit, type AchievementEvt, type MissionEvt, type RankUpEvt } from './events';
import type { RankInfo } from './vip';

export type User = {
  id: number;
  username: string;
  role: 'user' | 'admin';
  balance: number;
  createdAt: number;
  lastBonusAt: number;
  totalWagered: number;
  totalWon: number;
  betsCount: number;
  mutedUntil?: number;
  level?: number;
  tier?: string;
  rank?: RankInfo;
  rakeback?: number;
  bio?: string;
};

export type LevelUp = { level: number; reward: number };
let levelUpListener: ((lu: LevelUp) => void) | null = null;
/** The level-up overlay registers itself here (keeps the store free of UI imports). */
export const onLevelUp = (fn: (lu: LevelUp) => void) => (levelUpListener = fn);

export type SiteConfig = {
  minBet: number;
  maxBet: number;
  dailyBonus: number;
  announcement: string;
  disabledGames: string[];
  chatEnabled?: boolean;
  features?: { rakeback: boolean; reloads: boolean; missions: boolean; jackpot: boolean; race: boolean; tips: boolean; rain: boolean; referrals: boolean };
};

type State = {
  user: User | null;
  ready: boolean;
  config: SiteConfig | null;
  authOpen: false | 'login' | 'register';
  muted: boolean;
  init: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  setBalance: (b: number) => void;
  setUser: (u: User) => void;
  openAuth: (m: false | 'login' | 'register') => void;
  toggleMute: () => void;
  loadConfig: () => Promise<void>;
  setAnnouncement: (a: string) => void;
};

export const useStore = create<State>((set, get) => ({
  user: null,
  ready: false,
  config: null,
  authOpen: false,
  muted: localStorage.getItem('zg_muted') === '1',
  async init() {
    setUnauthorizedHandler(() => get().logout());
    setBetHandler((d) => {
      if (d.betId) useSession.getState().record(d);
      const u = get().user;
      if (u && d.betId && typeof d.amount === 'number') {
        const next: User = { ...u, totalWagered: u.totalWagered + d.amount, betsCount: u.betsCount + 1 };
        if (typeof d.rewards?.rakeback === 'number') next.rakeback = d.rewards.rakeback;
        set({ user: next });
      }
      if (d.levelUp) levelUpListener?.(d.levelUp as LevelUp);
      const rw = d.rewards;
      if (rw) {
        (rw.achievements as AchievementEvt[] | undefined)?.forEach((a) => emit('achievement', a));
        (rw.missions as MissionEvt[] | undefined)?.forEach((m) => emit('mission', m));
        if (rw.rankUp) {
          emit('rankUp', rw.rankUp as RankUpEvt);
          get().refresh().catch(() => {});
        }
      }
    });
    get().loadConfig();
    if (tokenStore.get()) {
      try {
        const { user } = await api<{ user: User }>('/auth/me', { silent: true });
        set({ user });
      } catch {
        tokenStore.set(null);
      }
    }
    set({ ready: true });
  },
  async loadConfig() {
    try {
      set({ config: await api<SiteConfig>('/config', { silent: true }) });
    } catch {
      /* offline */
    }
  },
  async login(username, password) {
    const r = await api<{ token: string; user: User }>('/auth/login', { body: { username, password } });
    tokenStore.set(r.token);
    set({ user: r.user, authOpen: false });
  },
  async register(username, password) {
    const ref = localStorage.getItem('zg-ref') || undefined;
    const r = await api<{ token: string; user: User; referralBonus?: number }>('/auth/register', { body: { username, password, ref } });
    tokenStore.set(r.token);
    localStorage.removeItem('zg-ref');
    set({ user: r.user, authOpen: false });
    if (r.referralBonus) toast.success(`Invite bonus: +${r.referralBonus} coins`, { className: 'zg-toast' });
  },
  logout() {
    tokenStore.set(null);
    set({ user: null });
  },
  async refresh() {
    if (!tokenStore.get()) return;
    const { user } = await api<{ user: User }>('/auth/me', { silent: true });
    set({ user });
  },
  setBalance(b) {
    const u = get().user;
    if (u) set({ user: { ...u, balance: b } });
  },
  setUser: (user) => set({ user }),
  openAuth: (m) => set({ authOpen: m }),
  toggleMute() {
    const muted = !get().muted;
    localStorage.setItem('zg_muted', muted ? '1' : '0');
    set({ muted });
  },
  setAnnouncement(a) {
    const c = get().config;
    if (c) set({ config: { ...c, announcement: a } });
  },
}));

/** Returns true if logged in, otherwise opens the auth modal. */
export const requireLogin = () => {
  const s = useStore.getState();
  if (s.user) return true;
  s.openAuth('login');
  return false;
};
