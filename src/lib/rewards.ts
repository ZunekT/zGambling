import { create } from 'zustand';
import { api } from './api';
import { useStore, type User } from './store';
import type { Rank, RankInfo } from './vip';

export type Mission = { slot: number; key: string; title: string; param: string | null; target: number; progress: number; reward: number; claimed: boolean; done: boolean };
type Reload = { rate: number; base: number; amount: number; nextAt: number; eligible: boolean };
export type RewardsSummary = {
  rank: RankInfo;
  perks: Rank;
  rakeback: { enabled: boolean; available: number; rate: number; claimed: number };
  reloads: {
    enabled: boolean;
    daily: { amount: number; nextAt: number; mult: number };
    weekly: Reload;
    monthly: Reload;
    cashback: Reload;
    wheel: { nextAt: number; mult: number; segments: number[] };
  };
  rankRewards: { available: number; pending: { index: number; name: string; reward: number }[] };
  missions: Mission[];
  achievements: { unlocked: number; total: number };
  referral: { code: string; count: number; available: number; total: number; bonus: number } | null;
  jackpot: { amount: number; enabled: boolean };
};
export type Achievement = { key: string; name: string; desc: string; reward: number; tier: 'common' | 'rare' | 'epic' | 'legendary'; unlockedAt: number | null; share: number };

type S = { data: RewardsSummary | null; loading: boolean; load: () => Promise<void> };
export const useRewards = create<S>((set) => ({
  data: null,
  loading: false,
  async load() {
    if (!useStore.getState().user) return set({ data: null });
    set({ loading: true });
    try {
      set({ data: await api<RewardsSummary>('/rewards', { silent: true }) });
    } catch {
      /* offline */
    } finally {
      set({ loading: false });
    }
  },
}));

/** POST a claim, apply the returned user and refresh the hub. */
export async function claim<T = Record<string, unknown>>(path: string, body: unknown = {}) {
  const r = await api<T & { user?: User }>(path, { body });
  if (r.user) useStore.getState().setUser(r.user);
  useRewards.getState().load();
  return r;
}

/** How much can be claimed right now (drives the dot on the Rewards nav item). */
export function claimable(d: RewardsSummary | null) {
  if (!d) return 0;
  const now = Date.now();
  let n = 0;
  if (d.rakeback.available >= 0.01) n++;
  if (d.rankRewards.available > 0) n++;
  if (d.reloads.enabled) {
    if (now >= d.reloads.daily.nextAt) n++;
    if (now >= d.reloads.wheel.nextAt) n++;
    for (const k of ['weekly', 'monthly', 'cashback'] as const) if (d.reloads[k].eligible && now >= d.reloads[k].nextAt && d.reloads[k].amount >= 1) n++;
  }
  n += d.missions.filter((m) => m.done && !m.claimed).length;
  if (d.referral && d.referral.available >= 0.01) n++;
  return n;
}
