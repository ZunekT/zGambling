import { HttpError } from '../../auth.js';
import { instantBet, registerEdge, registerLabel } from '../../bank.js';
import { ORACLE, ORACLE_MODES, RTP, oracleMax, oracleResolve, own } from './_inst2.js';

/** Oracle — turn three omen cards; their multipliers multiply. */
export default function register(router) {
  registerLabel('oracle', 'Oracle');
  registerEdge('oracle', 1 - RTP);

  const table = Object.fromEntries(
    ORACLE_MODES.map((mode) => [mode, { max: oracleMax(mode), cards: ORACLE[mode].map(({ id, name, rank, m, w, p }) => ({ id, name, rank, m, w, p })) }])
  );
  router.get('/oracle/table', (_req, res) => res.json(table));

  router.post('/oracle', (req, res) => {
    const raw = req.body?.mode;
    if (raw !== undefined && raw !== null && !own(ORACLE, raw)) throw new HttpError(400, 'Unknown deck — choose calm or wild');
    const mode = raw ?? 'wild';
    res.json(
      instantBet(req.user, 'oracle', req.body?.amount, (rng) => {
        const { cards, steps, multiplier } = oracleResolve(rng, mode);
        const deck = ORACLE[mode];
        return {
          mode,
          cards: cards.map((i) => ({ index: i, id: deck[i].id, name: deck[i].name, rank: deck[i].rank, m: deck[i].m })),
          steps,
          multiplier,
          log: { mode, cards },
        };
      })
    );
  });
}
