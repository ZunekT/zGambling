// Casino Hold'em — ante, two hole cards each and a three-card flop; call (2× ante) or fold; then turn and river.
// Dealer qualifies with a pair of fours or better. Ante pays: royal 100, straight flush 20, quads 10, full house 3, flush 2, else 1 (X to 1).
// Classic game: ≈ 97.8% return of the ante with good play.
import { HttpError } from '../../auth.js';
import { registerLabel, registerEdge } from '../../bank.js';
import { stateful } from '../framework.js';
import { shuffledDeck, bestHand, settleHoldem, HOLDEM_ANTE, PK_NAMES } from './_cards2.js';

const c2 = (cents) => Math.round(cents) / 100;
const mult = (total, amount) => (total > 0 ? (total + 0.001) / amount : 0);

export default function register(router) {
  registerLabel('holdem', "Casino Hold'em");
  registerEdge('holdem', 0.022);

  router.get('/holdem/table', (_req, res) => res.json({ ante: HOLDEM_ANTE, names: PK_NAMES, dealerQualifies: 'Pair of fours', call: 2 }));

  stateful(router, 'holdem', {
    start: (_b, rng) => {
      const deck = shuffledDeck(rng);
      return { player: deck.slice(0, 2), dealer: deck.slice(2, 4), board: deck.slice(4, 9), ante: 0, call: 0, folded: false, result: null };
    },
    view: (s, reveal) => {
      const shown = reveal ? s.board : s.board.slice(0, 3);
      const mine = bestHand([...s.player, ...shown]);
      return {
        player: s.player,
        dealer: reveal ? s.dealer : [null, null],
        board: shown,
        playerHand: mine.label,
        playerBest: mine.best,
        call: c2(s.call),
        folded: s.folded,
        ...(reveal && s.result
          ? {
              dealerHand: s.result.dealer.label,
              dealerBest: s.result.dealer.best,
              finalHand: s.result.player.label,
              finalBest: s.result.player.best,
              qualifies: s.result.qualifies,
              outcome: s.result.outcome,
              antePays: s.result.antePay,
              lines: { ante: c2(s.result.lines.ante), call: c2(s.result.lines.call) },
            }
          : {}),
      };
    },
    log: (s) => ({ player: s.player, dealer: s.dealer, board: s.board, folded: s.folded, outcome: s.result?.outcome }),
    actions: {
      call: (s, _b, ctx) => {
        if (s.result) throw new HttpError(400, 'Hand already settled');
        s.ante = s.amount;
        ctx.debit(2 * s.ante);
        s.call = 2 * s.ante;
        s.result = settleHoldem(s);
        return { done: true, multiplier: mult(s.result.total, s.amount) };
      },
      fold: (s) => {
        if (s.result) throw new HttpError(400, 'Hand already settled');
        s.ante = s.amount;
        s.folded = true;
        s.result = settleHoldem(s);
        return { done: true, multiplier: 0 };
      },
    },
  });
}
