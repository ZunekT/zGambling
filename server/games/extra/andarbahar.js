// Andar Bahar — a shuffled 52-card deck; the first card is the joker, turned face up. The remaining cards are dealt
// alternately to Andar and Bahar (first card to Andar) until one matches the joker's rank.
// The three matching cards sit uniformly among the 51 positions, so the first match lands on card k (1..49) with
// P(k) = C(51-k, 2) / C(51, 3). Andar (odd k) = 10725/20825 = 51.50%, Bahar (even k) = 10100/20825 = 48.50%.
//   Andar pays 0.9:1 -> 97.85%     Bahar pays 1:1 -> 97.00%
// Side bets on the number of cards dealt (including the matching card) are priced from the same distribution (~98%).
import { multiBet, registerLabel, registerEdge } from '../../bank.js';
import { shoe, choose, round4 } from './_cards3.js';

const TOTAL = choose(51, 3);
const pCount = (k) => choose(51 - k, 2) / TOTAL;
const pRange = (lo, hi) => {
  let p = 0;
  for (let k = lo; k <= hi; k++) p += pCount(k);
  return p;
};

export const AB_MAIN = { andar: 1.9, bahar: 2 };
export const AB_SIDES = [
  { id: 'c1', lo: 1, hi: 5, m: 3.6 },
  { id: 'c6', lo: 6, hi: 10, m: 4.5 },
  { id: 'c11', lo: 11, hi: 15, m: 5.8 },
  { id: 'c16', lo: 16, hi: 25, m: 4.5 },
  { id: 'c26', lo: 26, hi: 30, m: 16 },
  { id: 'c31', lo: 31, hi: 35, m: 26.5 },
  { id: 'c36', lo: 36, hi: 40, m: 52 },
  { id: 'c41', lo: 41, hi: 49, m: 124 },
].map((s) => ({ ...s, p: round4(pRange(s.lo, s.hi)), rtp: round4(s.m * pRange(s.lo, s.hi)) }));

let P_ANDAR = 0; // Andar receives the odd-numbered cards
for (let k = 1; k <= 49; k += 2) P_ANDAR += pCount(k);
export const AB_RTP = { andar: round4(AB_MAIN.andar * P_ANDAR), bahar: round4(AB_MAIN.bahar * (1 - P_ANDAR)) };
const PAYS = { ...AB_MAIN, ...Object.fromEntries(AB_SIDES.map((s) => [s.id, s.m])) };

export function playAndarBahar(rng) {
  const deck = shoe(rng);
  const joker = deck[0];
  const andar = [], bahar = [];
  let count = 0, winner = null;
  for (let i = 1; i < deck.length && !winner; i++) {
    count++;
    const pile = count % 2 ? andar : bahar;
    pile.push(deck[i]);
    if (deck[i].r === joker.r) winner = count % 2 ? 'andar' : 'bahar';
  }
  const side = AB_SIDES.find((s) => count >= s.lo && count <= s.hi).id;
  return { joker, andar, bahar, winner, count, side };
}

export default function register(router) {
  registerLabel('andarbahar', 'Andar Bahar');
  registerEdge('andarbahar', round4(1 - (AB_RTP.andar + AB_RTP.bahar) / 2));

  router.get('/andarbahar/table', (_req, res) =>
    res.json({
      main: Object.fromEntries(Object.entries(AB_MAIN).map(([k, m]) => [k, { m, p: round4(k === 'andar' ? P_ANDAR : 1 - P_ANDAR), rtp: AB_RTP[k] }])),
      sides: AB_SIDES,
    })
  );

  router.post('/andarbahar', (req, res) => {
    res.json(
      multiBet(req.user, 'andarbahar', req.body?.bets, (k) => Object.hasOwn(PAYS, k), (rng) => {
        const r = playAndarBahar(rng);
        return { ...r, pays: { [r.winner]: AB_MAIN[r.winner], [r.side]: PAYS[r.side] } };
      })
    );
  });
}
