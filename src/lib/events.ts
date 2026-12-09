// Tiny typed event bus for celebrations that are triggered from data layers (bet responses, the live stream).
import type { RankInfo } from './vip';

export type AchievementEvt = { key: string; name: string; desc: string; reward: number; tier: 'common' | 'rare' | 'epic' | 'legendary' };
export type MissionEvt = { slot: number; title: string; reward: number };
export type RankUpEvt = { index: number; key: string; name: string; color: string; reward: number };
export type JackpotEvt = { user: string; game: string; amount: number; mine: boolean };
type Events = { achievement: AchievementEvt; mission: MissionEvt; rankUp: RankUpEvt; jackpot: JackpotEvt; rank: RankInfo };

const handlers: { [K in keyof Events]?: Set<(e: Events[K]) => void> } = {};
export function on<K extends keyof Events>(k: K, fn: (e: Events[K]) => void) {
  const set = (handlers[k] ??= new Set() as never) as Set<(e: Events[K]) => void>;
  set.add(fn);
  return () => set.delete(fn);
}
export function emit<K extends keyof Events>(k: K, e: Events[K]) {
  (handlers[k] as Set<(e: Events[K]) => void> | undefined)?.forEach((fn) => fn(e));
}
