import { useEffect, useState } from 'react';
import { api } from './api';
import { useStore } from './store';

export type RankInfo = {
  index: number;
  key: string;
  name: string;
  color: string;
  min: number;
  next: { key: string; name: string; min: number; color: string } | null;
  progress: number;
};
export type Rank = {
  index: number; key: string; name: string; min: number; color: string;
  rakeback: number; daily: number; weekly: number; monthly: number; cashback: number; wheel: number; reward: number;
};

let cache: Rank[] | null = null;
let pending: Promise<Rank[]> | null = null;
export function loadRanks() {
  if (cache) return Promise.resolve(cache);
  pending ||= api<{ ranks: Rank[] }>('/vip', { silent: true }).then((r) => (cache = r.ranks));
  return pending;
}
export function useRanks() {
  const [ranks, setRanks] = useState<Rank[] | null>(cache);
  useEffect(() => {
    if (!cache) loadRanks().then(setRanks).catch(() => {});
  }, []);
  return ranks;
}

/** bronze/silver/gold, platinum, diamond, obsidian — drives the emblem shape. */
export const rankFamily = (key: string) => key.replace(/[0-9]+$/, '');
export const rankTier = (key: string) => Number(key.match(/(\d)$/)?.[1] ?? 0);
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d).replace(/\.0+$/, '')}%`;

/** The rank for a wager total, computed on the client so the badge moves with every bet. */
export function rankAt(ranks: Rank[] | null, wagered: number): RankInfo | null {
  if (!ranks?.length) return null;
  let i = 0;
  while (i + 1 < ranks.length && wagered >= ranks[i + 1].min) i++;
  const r = ranks[i];
  const n = ranks[i + 1] ?? null;
  return {
    index: i, key: r.key, name: r.name, color: r.color, min: r.min,
    next: n && { key: n.key, name: n.name, min: n.min, color: n.color },
    progress: n ? Math.min(1, (wagered - r.min) / (n.min - r.min)) : 1,
  };
}

/** Live rank of the signed-in player: server value until the ladder loads, then recomputed from the wager total. */
export function useMyRank(): RankInfo | null {
  const ranks = useRanks();
  const wagered = useStore((s) => s.user?.totalWagered ?? 0);
  const fromServer = useStore((s) => s.user?.rank ?? null);
  return rankAt(ranks, wagered) ?? fromServer;
}
