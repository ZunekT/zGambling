// Deep Cast — choose a depth and cast; a weighted catch table per depth decides the haul. Every depth returns 99%:
// the junk weight of each table is solved from the rest so the expected multiplier is exactly 0.99.
import { instantBet, registerLabel, registerEdge } from '../../bank.js';
import { RTP, choice, withOdds } from './_sport.js';

const F = (id, name, rarity, m, w, size) => ({ id, name, rarity, m, w, size });
const RAW = {
  shallows: [
    F('weeds', 'Tangle of weeds', 'junk', 0, 0, 0.3), F('boot', 'Old boot', 'junk', 0, 10, 0.5),
    F('minnow', 'Minnow', 'common', 0.5, 30, 0.2), F('perch', 'Perch', 'common', 0.9, 26, 0.35), F('bass', 'Striped bass', 'uncommon', 1.4, 18, 0.55),
    F('trout', 'Rainbow trout', 'uncommon', 2, 10, 0.6), F('pike', 'Pike', 'rare', 5, 2.6, 0.85), F('carp', 'Golden carp', 'legendary', 20, 0.25, 0.7),
  ],
  reef: [
    F('kelp', 'Kelp', 'junk', 0, 0, 0.4), F('can', 'Rusty can', 'junk', 0, 10, 0.3),
    F('clown', 'Clownfish', 'common', 0.4, 26, 0.25), F('snapper', 'Snapper', 'common', 1, 20, 0.5), F('grouper', 'Grouper', 'uncommon', 2, 10, 0.75),
    F('barracuda', 'Barracuda', 'rare', 4, 5, 0.9), F('sword', 'Swordfish', 'epic', 12, 1.2, 1), F('marlin', 'Blue marlin', 'legendary', 60, 0.12, 1),
  ],
  abyss: [
    F('nothing', 'Nothing but dark water', 'junk', 0, 0, 0), F('net', 'Ghost net', 'junk', 0, 12, 0.6),
    F('lantern', 'Lanternfish', 'common', 0.5, 25, 0.2), F('gulper', 'Gulper eel', 'uncommon', 2, 10, 0.7), F('angler', 'Anglerfish', 'rare', 6, 3, 0.55),
    F('squid', 'Giant squid', 'epic', 40, 0.35, 1), F('leviathan', 'Leviathan', 'mythic', 200, 0.03, 1), F('kraken', 'The Kraken', 'mythic', 1000, 0.004, 1),
  ],
};
// solve the first junk row's weight so that E[m] = RTP exactly
export const DEEPCAST = Object.fromEntries(
  Object.entries(RAW).map(([depth, rows]) => {
    const W = rows.slice(1).reduce((s, r) => s + r.w, 0);
    const E = rows.reduce((s, r) => s + r.m * r.w, 0);
    const junk = E / RTP - W;
    if (!(junk > 0)) throw new Error(`deepcast/${depth}: table pays more than ${RTP}`);
    return [depth, withOdds([{ ...rows[0], w: junk }, ...rows.slice(1)])];
  }),
);
const DEPTHS = Object.keys(DEEPCAST);

export default function register(router) {
  registerLabel('deepcast', 'Deep Cast');
  registerEdge('deepcast', 1 - RTP);
  router.get('/deepcast/table', (_req, res) => res.json({ rtp: RTP, depths: DEEPCAST }));
  router.post('/deepcast', (req, res) => {
    const depth = choice(req.body?.depth, DEPTHS, 'Pick a depth: shallows, reef or abyss');
    res.json(
      instantBet(req.user, 'deepcast', req.body?.amount, (rng) => {
        const fish = rng.pickWeighted(DEEPCAST[depth]);
        const bite = 0.6 + rng.next() * 1.6; // seconds of tension before the reel-in (cosmetic)
        return { depth, catch: { id: fish.id, name: fish.name, rarity: fish.rarity, m: fish.m, size: fish.size }, bite: Math.round(bite * 100) / 100, multiplier: fish.m, log: { depth, fish: fish.id } };
      }),
    );
  });
}
