// Lucky Seven — two dice, every bet priced at 99%: under 7, exactly 7, over 7, any double, odd or even total.
import { multiBet, registerLabel, registerEdge } from '../../bank.js';

const r3 = (x) => Math.round(x * 1000) / 1000;
export const L7 = {
  under: { m: r3((0.99 * 36) / 15), p: 15 / 36, test: (a, b) => a + b < 7 },
  seven: { m: r3((0.99 * 36) / 6), p: 6 / 36, test: (a, b) => a + b === 7 },
  over: { m: r3((0.99 * 36) / 15), p: 15 / 36, test: (a, b) => a + b > 7 },
  doubles: { m: r3((0.99 * 36) / 6), p: 6 / 36, test: (a, b) => a === b },
  odd: { m: 1.98, p: 0.5, test: (a, b) => (a + b) % 2 === 1 },
  even: { m: 1.98, p: 0.5, test: (a, b) => (a + b) % 2 === 0 },
};

export default function register(router) {
  registerLabel('luckyseven', 'Lucky Seven');
  registerEdge('luckyseven', 0.01);
  router.get('/luckyseven/table', (_req, res) => res.json(Object.fromEntries(Object.entries(L7).map(([k, v]) => [k, { m: v.m, p: v.p }]))));
  router.post('/luckyseven', (req, res) => {
    res.json(
      multiBet(req.user, 'luckyseven', req.body?.bets, (k) => Object.hasOwn(L7, k), (rng) => {
        const dice = [rng.int(6) + 1, rng.int(6) + 1];
        const pays = {};
        for (const [k, v] of Object.entries(L7)) if (v.test(dice[0], dice[1])) pays[k] = v.m;
        return { dice, total: dice[0] + dice[1], pays };
      }),
    );
  });
}
