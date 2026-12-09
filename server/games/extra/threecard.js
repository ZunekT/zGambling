// Three Card Poker — ante against the dealer plus an optional Pair Plus side bet on the player's own hand.
// Deal three cards each from one shuffled deck. Play (raise = ante) or fold. Dealer opens with queen high.
// Classic paytables: ante bonus SF 5:1 / trips 4:1 / straight 1:1; Pair Plus SF 40 / trips 30 / straight 6 / flush 4 / pair 1.
// RTP: ante+play with the Q-6-4 strategy ≈ 96.6% of the ante (≈ 98.0% of all money wagered); Pair Plus ≈ 97.7%.
import { HttpError } from '../../auth.js';
import { registerLabel, registerEdge, parseAmount } from '../../bank.js';
import { stateful } from '../framework.js';
import { shuffledDeck, eval3, settleThreeCard, tcShouldPlay, tcQualifies, PAIR_PLUS, ANTE_BONUS } from './_cards2.js';

const c2 = (cents) => Math.round(cents) / 100;
const mult = (total, amount) => (total > 0 ? (total + 0.001) / amount : 0); // payout = floor(amount × mult) = total

export default function register(router) {
  registerLabel('threecard', 'Three Card Poker');
  registerEdge('threecard', 0.025);

  router.get('/threecard/table', (_req, res) => res.json({ pairPlus: PAIR_PLUS, anteBonus: ANTE_BONUS, dealerQualifies: 'Queen high', strategy: 'Play Q-6-4 or better' }));

  stateful(router, 'threecard', {
    validate: (b) => {
      if (b.pairPlus !== undefined && b.pairPlus !== null && Number(b.pairPlus) !== 0) parseAmount(b.pairPlus);
    },
    start: (b, rng, ctx) => {
      const deck = shuffledDeck(rng);
      const pp = Number(b.pairPlus) > 0 ? parseAmount(b.pairPlus) : 0;
      if (pp) ctx.debit(pp);
      return { ante: parseAmount(b.amount), pp, play: 0, folded: false, player: deck.slice(0, 3), dealer: deck.slice(3, 6), result: null };
    },
    view: (s, reveal) => {
      const hand = eval3(s.player);
      return {
        player: s.player,
        dealer: reveal ? s.dealer : [null, null, null],
        playerHand: hand.label,
        playerCat: hand.cat,
        advice: tcShouldPlay(hand) ? 'play' : 'fold',
        ante: c2(s.ante),
        pairPlus: c2(s.pp),
        play: c2(s.play),
        folded: s.folded,
        ...(reveal && s.result
          ? {
              dealerHand: s.result.dealer.label,
              qualifies: s.result.qualifies,
              outcome: s.result.outcome,
              lines: Object.fromEntries(Object.entries(s.result.lines).map(([k, v]) => [k, c2(v)])),
            }
          : {}),
      };
    },
    log: (s) => ({ player: s.player, dealer: s.dealer, folded: s.folded, outcome: s.result?.outcome }),
    actions: {
      play: (s, _b, ctx) => {
        if (s.result) throw new HttpError(400, 'Hand already settled');
        ctx.debit(s.ante);
        s.play = s.ante;
        s.result = settleThreeCard(s);
        return { done: true, multiplier: mult(s.result.total, s.amount) };
      },
      fold: (s) => {
        if (s.result) throw new HttpError(400, 'Hand already settled');
        s.folded = true;
        s.result = settleThreeCard(s);
        return { done: true, multiplier: mult(s.result.total, s.amount) };
      },
    },
  });
}

export { tcQualifies };
