import { useEffect, useState } from 'react';
import { api } from './api';

export type SlotSymbol = { id: string; e?: string; t?: string; color?: string; wild: boolean; scatter: boolean; mystery?: boolean; mult?: number[]; pays?: Record<string, number> };
export type SlotConfig = {
  id: string;
  name: string;
  tagline: string;
  mode: 'lines' | 'ways' | 'cluster' | 'adjacent';
  reels: number;
  rows: number;
  theme: { from: string; to: string; accent: string; glow: string; pattern: string };
  volatility: string;
  maxWin: number;
  rtp: number;
  isNew?: boolean;
  features?: string[];
  expandWild?: boolean;
  wildMult?: number[];
  stickyWilds?: boolean;
  cascadeMult?: boolean;
  cascadeBase?: boolean;
  /** lines pay left to right and right to left */
  bothWays?: boolean;
  /** free-spin wilds stay and step one reel left each spin */
  walkingWilds?: boolean;
  /** free spins start at ×1 and gain +1 after every winning spin */
  fsMultiplier?: boolean;
  fsMultMax?: number;
  /** chance a mystery reveal turns into the wild (present on machines with mystery symbols) */
  mysteryWild?: number;
  /** price of a guaranteed feature, in bets */
  buyCost?: number;
  lines?: number[][];
  ways?: number;
  fs?: { trigger: number; spins: number; mult?: number; retrigger?: number };
  symbols: SlotSymbol[];
};

let cache: SlotConfig[] | null = null;
let pending: Promise<SlotConfig[]> | null = null;
export function loadSlots() {
  if (cache) return Promise.resolve(cache);
  pending ||= api<SlotConfig[]>('/slots', { silent: true }).then((r) => (cache = r));
  return pending;
}
export function useSlots() {
  const [slots, setSlots] = useState<SlotConfig[] | null>(cache);
  useEffect(() => {
    if (!cache) loadSlots().then(setSlots).catch(() => setSlots([]));
  }, []);
  return slots;
}
export const modeLabel = (s: SlotConfig) =>
  s.mode === 'lines' ? `${s.lines?.length} lines` : s.mode === 'ways' ? `${s.ways} ways` : s.mode === 'adjacent' ? 'Connected clusters' : 'Pay anywhere';
