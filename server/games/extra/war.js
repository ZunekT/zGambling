// Casino War — one card each from a single shuffled 52-card deck, aces high.
// Main bet ("war"): higher card pays 1:1. A tie goes to war automatically (no raise): burn three,
// one more card each; if the player's war card is higher or equal the main bet pays 1:2, otherwise it loses.
// Side bet ("tie"): the first two cards tie.
//
// Exact odds (single deck): P(higher) = 24/51, P(tie) = 3/51 = 1/17,
// war cards are two random cards of the remaining 50 -> P(war tie) = 146/2450, P(war >=) = 2596/4900.
// Paying a won war 1:1 would return 100.35% (player edge), so a won war pays 1:2 instead:
//   RTP(main) = 2·24/51 + 1.5·(3/51)·(2596/4900) = 98.79%      RTP(tie) = 16.8/17 = 98.82%
import { multiBet, registerLabel, registerEdge } from '../../bank.js';
import { hi, shoe, round4 } from './_cards3.js';

export const WAR_PAYS = { win: 2, warWin: 1.5, tie: 16.8 };

const P_HIGHER = 24 / 51;
const P_TIE = 3 / 51;
const P_WAR_GE = (1 + (2 + 12 * 4 * 3) / (50 * 49)) / 2;
export const WAR_RTP = {
  war: round4(WAR_PAYS.win * P_HIGHER + WAR_PAYS.warWin * P_TIE * P_WAR_GE),
  tie: round4(WAR_PAYS.tie * P_TIE),
};

/** Deals one round. Deck order: player, dealer, then (on a tie) three burns, player war card, dealer war card. */
export function playWar(rng) {
  const deck = shoe(rng);
  const player = deck[0], dealer = deck[1];
  const tie = hi(player) === hi(dealer);
  if (!tie) return { player, dealer, tie, war: null, outcome: hi(player) > hi(dealer) ? 'win' : 'lose' };
  const war = { burn: deck.slice(2, 5), player: deck[5], dealer: deck[6] };
  return { player, dealer, tie, war, outcome: hi(war.player) >= hi(war.dealer) ? 'warWin' : 'warLose' };
}

export function warPays(r) {
  return {
    war: r.outcome === 'win' ? WAR_PAYS.win : r.outcome === 'warWin' ? WAR_PAYS.warWin : 0,
    tie: r.tie ? WAR_PAYS.tie : 0,
  };
}

export default function register(router) {
  registerLabel('war', 'Casino War');
  registerEdge('war', round4(1 - WAR_RTP.war));

  router.get('/war/table', (_req, res) =>
    res.json({
      pays: WAR_PAYS,
      rtp: WAR_RTP,
      odds: { higher: round4(P_HIGHER), tie: round4(P_TIE), lower: round4(P_HIGHER), warWin: round4(P_WAR_GE) },
    })
  );

  router.post('/war', (req, res) => {
    res.json(
      multiBet(req.user, 'war', req.body?.bets, (k) => k === 'war' || k === 'tie', (rng) => {
        const r = playWar(rng);
        return { ...r, pays: warPays(r) };
      })
    );
  });
}
