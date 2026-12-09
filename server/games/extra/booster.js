import { HttpError } from '../../auth.js';
import { instantBet, registerEdge, registerLabel } from '../../bank.js';
import { BOOSTER, BOOSTER_TIERS, RTP, boosterResolve, own } from './_inst2.js';

/** Booster — rip a pack of five; the card multipliers add up. */
export default function register(router) {
  registerLabel('booster', 'Booster');
  registerEdge('booster', 1 - RTP);

  router.get('/booster/table', (_req, res) => res.json(BOOSTER));

  router.post('/booster', (req, res) => {
    const raw = req.body?.tier;
    if (raw !== undefined && raw !== null && !own(BOOSTER, raw)) throw new HttpError(400, 'Unknown pack — choose starter, premium or collector');
    const tier = raw ?? 'starter';
    res.json(
      instantBet(req.user, 'booster', req.body?.amount, (rng) => {
        const { cards, multiplier } = boosterResolve(rng, tier);
        const items = BOOSTER[tier].items;
        return {
          tier,
          // draw order; the page reveals them sorted, rarest last
          cards: cards.map((i) => ({ index: i, rarity: items[i].rarity, m: items[i].m })),
          multiplier,
          log: { tier, cards },
        };
      })
    );
  });
}
