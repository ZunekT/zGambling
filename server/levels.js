// Player levels: XP = coins wagered. Every level-up pays a small coin reward.
export const xpFor = (level) => (level <= 1 ? 0 : Math.round(100 * Math.pow(level - 1, 2.05)));

export function levelFor(wageredCents) {
  const xp = wageredCents / 100;
  let lo = 1, hi = 1000;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (xp >= xpFor(mid)) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export const rewardFor = (level) => 25 * level;

const TIERS = [
  [1, 'Rookie'], [5, 'Regular'], [10, 'High roller'], [20, 'Shark'], [35, 'Whale'], [50, 'Legend'],
];
export const tierFor = (level) => [...TIERS].reverse().find(([min]) => level >= min)[1];

export function levelInfo(wageredCents) {
  const level = levelFor(wageredCents);
  const xp = wageredCents / 100;
  const cur = xpFor(level), next = xpFor(level + 1);
  return { level, tier: tierFor(level), xp: Math.floor(xp), levelXp: cur, nextXp: next, progress: Math.min(1, (xp - cur) / Math.max(1, next - cur)) };
}
