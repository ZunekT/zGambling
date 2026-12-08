// VIP ranks are earned by lifetime wager (coins). Every rank raises rakeback and the reload bonuses.
//   rakeback  share of the house edge returned on every wager
//   daily     multiplier on the daily bonus
//   weekly    share of the last 7 days' wager paid as a weekly bonus
//   monthly   share of the last 30 days' wager paid as a monthly bonus
//   cashback  share of the last 7 days' net loss returned
//   wheel     multiplier on the daily wheel prizes
//   reward    one-off coins for reaching the rank
export const RANKS = [
  { key: 'unranked', name: 'Unranked', min: 0, color: '#8d8f96', rakeback: 0.05, daily: 1, weekly: 0, monthly: 0, cashback: 0, wheel: 1, reward: 0 },
  { key: 'bronze', name: 'Bronze', min: 1_000, color: '#c7834f', rakeback: 0.08, daily: 1.2, weekly: 0.001, monthly: 0, cashback: 0.05, wheel: 1.5, reward: 25 },
  { key: 'silver', name: 'Silver', min: 5_000, color: '#c3c9d2', rakeback: 0.1, daily: 1.4, weekly: 0.0015, monthly: 0.002, cashback: 0.06, wheel: 2, reward: 100 },
  { key: 'gold', name: 'Gold', min: 20_000, color: '#e6c27a', rakeback: 0.12, daily: 1.6, weekly: 0.002, monthly: 0.003, cashback: 0.07, wheel: 3, reward: 400 },
  { key: 'platinum1', name: 'Platinum I', min: 50_000, color: '#dfe6f0', rakeback: 0.14, daily: 2, weekly: 0.0025, monthly: 0.004, cashback: 0.08, wheel: 5, reward: 1_000 },
  { key: 'platinum2', name: 'Platinum II', min: 100_000, color: '#dfe6f0', rakeback: 0.15, daily: 2.4, weekly: 0.003, monthly: 0.005, cashback: 0.09, wheel: 7, reward: 2_000 },
  { key: 'platinum3', name: 'Platinum III', min: 250_000, color: '#dfe6f0', rakeback: 0.16, daily: 3, weekly: 0.0035, monthly: 0.006, cashback: 0.1, wheel: 10, reward: 5_000 },
  { key: 'diamond1', name: 'Diamond I', min: 500_000, color: '#7fd6ff', rakeback: 0.18, daily: 4, weekly: 0.004, monthly: 0.007, cashback: 0.12, wheel: 15, reward: 10_000 },
  { key: 'diamond2', name: 'Diamond II', min: 1_000_000, color: '#7fd6ff', rakeback: 0.2, daily: 5, weekly: 0.0045, monthly: 0.008, cashback: 0.14, wheel: 20, reward: 20_000 },
  { key: 'diamond3', name: 'Diamond III', min: 2_500_000, color: '#7fd6ff', rakeback: 0.22, daily: 6, weekly: 0.005, monthly: 0.009, cashback: 0.16, wheel: 30, reward: 50_000 },
  { key: 'obsidian', name: 'Obsidian', min: 5_000_000, color: '#d4ff3a', rakeback: 0.25, daily: 8, weekly: 0.006, monthly: 0.01, cashback: 0.2, wheel: 50, reward: 100_000 },
];

/** Rank index for a lifetime wager given in cents. */
export function rankIndexFor(wageredCents) {
  const coins = wageredCents / 100;
  let i = 0;
  while (i + 1 < RANKS.length && coins >= RANKS[i + 1].min) i++;
  return i;
}

export function rankInfo(wageredCents) {
  const index = rankIndexFor(wageredCents);
  const r = RANKS[index];
  const next = RANKS[index + 1] ?? null;
  const coins = wageredCents / 100;
  return {
    index,
    key: r.key,
    name: r.name,
    color: r.color,
    min: r.min,
    next: next ? { key: next.key, name: next.name, min: next.min, color: next.color } : null,
    progress: next ? Math.min(1, Math.max(0, (coins - r.min) / (next.min - r.min))) : 1,
  };
}

export const publicRanks = () => RANKS.map((r, index) => ({ index, ...r }));
