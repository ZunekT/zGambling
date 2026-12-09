// Deuces Wild video poker — every 2 is wild. Deal five from a shuffled deck, hold any, draw replacements from the same deck.
// Paytable (multiples of the stake): natural royal 800, four deuces 200, wild royal 25, five of a kind 16, straight flush 10,
// four of a kind 4, full house 4, flush 3, straight 2, three of a kind 1 — ≈ 99.7% with optimal play.
import { registerLabel, registerEdge } from '../../bank.js';
import { stateful } from '../framework.js';
import { shuffledDeck, deucesHand, DW_PAYS, DW_NAMES } from './_cards2.js';

export default function register(router) {
  registerLabel('deuces', 'Deuces Wild');
  registerEdge('deuces', 0.005);

  router.get('/deuces/table', (_req, res) => res.json({ pays: DW_PAYS, names: DW_NAMES }));

  stateful(router, 'deuces', {
    start: (_b, rng) => {
      const deck = shuffledDeck(rng);
      return { deck, hand: deck.slice(0, 5), final: null };
    },
    view: (s) => {
      const cards = s.final ?? s.hand;
      const hand = deucesHand(cards);
      return { cards, hand, handName: DW_NAMES[hand], drawn: !!s.final, pays: DW_PAYS };
    },
    log: (s) => ({ hand: deucesHand(s.final ?? s.hand) }),
    actions: {
      draw: (s, body) => {
        const hold = Array.isArray(body.hold) ? body.hold.slice(0, 5).map(Boolean) : [];
        let k = 5;
        s.final = s.hand.map((c, i) => (hold[i] ? c : s.deck[k++]));
        delete s.deck;
        return { done: true, multiplier: DW_PAYS[deucesHand(s.final)] };
      },
    },
  });
}
