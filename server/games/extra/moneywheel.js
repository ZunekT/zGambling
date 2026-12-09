// Money Wheel — 54 pockets on a big vertical wheel. Each tier pays its label; pocket counts keep every bet at ~97.8-98%.
import { multiBet, registerLabel, registerEdge } from '../../bank.js';

export const MW_TIERS = [
  { id: 't2', m: 2.2, count: 24, color: '#ece8df' },
  { id: 't3', m: 3.5, count: 15, color: '#b9d6ff' },
  { id: 't6', m: 6.6, count: 8, color: '#7fd6ff' },
  { id: 't13', m: 13.2, count: 4, color: '#e6c27a' },
  { id: 't26', m: 26.4, count: 2, color: '#ff4d2d' },
  { id: 't52', m: 52.9, count: 1, color: '#d4ff3a' },
].map((t) => ({ ...t, rtp: Math.round(((t.m * t.count) / 54) * 10000) / 10000 }));

/** Fixed pocket layout: rarer tiers spread as evenly as possible around the rim. */
export const MW_LAYOUT = (() => {
  const slots = new Array(54).fill(null);
  for (const t of [...MW_TIERS].reverse()) {
    if (t.id === 't2') continue;
    const step = 54 / t.count;
    for (let i = 0; i < t.count; i++) {
      let p = Math.round(i * step + step / 2 + (t.count * 7) % 5) % 54;
      while (slots[p]) p = (p + 1) % 54;
      slots[p] = t.id;
    }
  }
  return slots.map((x) => x ?? 't2');
})();

export default function register(router) {
  registerLabel('moneywheel', 'Money Wheel');
  registerEdge('moneywheel', 0.022);
  router.get('/moneywheel/table', (_req, res) => res.json({ tiers: MW_TIERS, layout: MW_LAYOUT }));
  router.post('/moneywheel', (req, res) => {
    res.json(
      multiBet(req.user, 'moneywheel', req.body?.bets, (k) => MW_TIERS.some((t) => t.id === k), (rng) => {
        const pocket = rng.int(54);
        const tier = MW_LAYOUT[pocket];
        return { pocket, tier, pays: { [tier]: MW_TIERS.find((t) => t.id === tier).m } };
      }),
    );
  });
}
