import { create } from 'zustand';
import { api, tokenStore, setUnauthorizedHandler, setBetHandler } from './api';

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
      const u = get().user;
      if (u && d.betId && typeof d.amount === 'number') set({ user: { ...u, totalWagered: u.totalWagered + d.amount, betsCount: u.betsCount + 1 } });
      if (d.levelUp) levelUpListener?.(d.levelUp as LevelUp);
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
    const r = await api<{ token: string; user: User }>('/auth/register', { body: { username, password } });
    tokenStore.set(r.token);
    set({ user: r.user, authOpen: false });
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
