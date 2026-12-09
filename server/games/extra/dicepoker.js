// Dice Poker — roll five dice, hold any of them, re-roll the rest once; the final hand pays.
// The re-roll is drawn at start (one die per position) so the whole round comes from one provably-fair nonce;
// it is never sent to the client before the player commits a hold.
// Paytable tuned by exact enumeration (7776 rolls x 32 holds, every re-roll enumerated): optimal-hold RTP 99.02%.
import { registerLabel, registerEdge } from '../../bank.js';
import { stateful } from '../framework.js';
import { parseHold, round4 } from './_cards3.js';

export const DP_HANDS = ['five', 'four', 'fullHouse', 'straight', 'three', 'twoPair', 'pair', 'none'];
export const DP_PAYS = { five: 16, four: 2, fullHouse: 1.6, straight: 1.5, three: 1, twoPair: 0.2, pair: 0, none: 0 };

export function diceHand(d) {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const v of d) c[v]++;
  const counts = c.slice(1).filter(Boolean).sort((a, b) => b - a);
  if (counts[0] === 5) return 'five';
  if (counts[0] === 4) return 'four';
  if (counts[0] === 3 && counts[1] === 2) return 'fullHouse';
  if (counts.length === 5 && (c[1] === 0 || c[6] === 0)) return 'straight';
  if (counts[0] === 3) return 'three';
  if (counts[0] === 2 && counts[1] === 2) return 'twoPair';
  if (counts[0] === 2) return 'pair';
  return 'none';
}

/** Expected return of every hold mask (bit i = keep die i) for a roll, by enumerating the re-rolls. */
export function holdValues(dice, pays = DP_PAYS) {
  const out = [];
  for (let mask = 0; mask < 32; mask++) {
    const free = [0, 1, 2, 3, 4].filter((i) => !(mask & (1 << i)));
    const n = 6 ** free.length;
    let ev = 0;
    const d = dice.slice();
    for (let x = 0; x < n; x++) {
      let y = x;
      for (const i of free) { d[i] = (y % 6) + 1; y = Math.floor(y / 6); }
      ev += pays[diceHand(d)];
    }
    out.push(ev / n);
  }
  return out;
}

/** Exact RTP of optimal play: average over all 7776 first rolls of the best hold's expected return. */
export function dicePokerRtp(pays = DP_PAYS) {
  const cache = new Map();
  let total = 0;
  for (let i = 0; i < 7776; i++) {
    const d = [];
    for (let j = 0, y = i; j < 5; j++, y = Math.floor(y / 6)) d.push((y % 6) + 1);
    const key = d.slice().sort().join('');
    if (!cache.has(key)) cache.set(key, Math.max(...holdValues(d, pays)));
    total += cache.get(key);
  }
  return total / 7776;
}
export const DP_RTP = 0.9902; // dicePokerRtp() = 0.990188 (checked in the verification scripts)

export default function register(router) {
  registerLabel('dicepoker', 'Dice Poker');
  registerEdge('dicepoker', round4(1 - DP_RTP));

  router.get('/dicepoker/table', (_req, res) => res.json({ pays: DP_PAYS, order: DP_HANDS, rtp: DP_RTP }));

  stateful(router, 'dicepoker', {
    start: (_b, rng) => {
      const die = () => rng.int(6) + 1;
      const dice = Array.from({ length: 5 }, die);
      const reroll = Array.from({ length: 5 }, die);
      return { dice, reroll, final: null, held: null };
    },
    view: (s) => ({
      dice: s.final ?? s.dice,
      first: s.dice,
      held: s.held,
      hand: diceHand(s.final ?? s.dice),
      rolled: !!s.final,
    }),
    log: (s) => ({ first: s.dice, held: s.held, final: s.final, hand: diceHand(s.final ?? s.dice) }),
    actions: {
      roll: (s, body) => {
        const hold = parseHold(body.hold);
        s.held = hold;
        s.final = s.dice.map((v, i) => (hold[i] ? v : s.reroll[i]));
        return { done: true, multiplier: DP_PAYS[diceHand(s.final)] };
      },
    },
  });
}
