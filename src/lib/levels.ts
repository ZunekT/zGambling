/** Mirror of server/levels.js — XP is coins wagered; computing it here lets the bar move on every bet. */
export const xpFor = (level: number) => (level <= 1 ? 0 : Math.round(100 * Math.pow(level - 1, 2.05)));
export const rewardFor = (level: number) => 25 * level;

export const TIERS: [number, string][] = [
  [1, 'Rookie'], [5, 'Regular'], [10, 'High roller'], [20, 'Shark'], [35, 'Whale'], [50, 'Legend'],
];
export const tierFor = (level: number) => [...TIERS].reverse().find(([min]) => level >= min)![1];

export function levelFor(xp: number) {
  let lo = 1, hi = 1000;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (xp >= xpFor(mid)) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export type LevelInfo = { level: number; tier: string; xp: number; levelXp: number; nextXp: number; progress: number };
export function levelInfo(wagered: number): LevelInfo {
  const level = levelFor(wagered);
  const cur = xpFor(level), next = xpFor(level + 1);
  return { level, tier: tierFor(level), xp: Math.floor(wagered), levelXp: cur, nextXp: next, progress: Math.min(1, Math.max(0, (wagered - cur) / Math.max(1, next - cur))) };
}
