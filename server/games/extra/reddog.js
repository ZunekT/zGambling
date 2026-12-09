// Red Dog (in-between) — two cards from an 8-deck shoe, aces high.
//   consecutive ranks  -> push, round over
//   a pair             -> third card at once: three of a kind pays 11:1, otherwise push
//   otherwise          -> the spread (ranks strictly between) is announced: 1 -> 5:1, 2 -> 4:1, 3 -> 2:1, 4+ -> 1:1.
//                         The player may raise (double the stake) or call; the third card must land strictly between.
// Exact RTP with optimal play (raise on spread 7+, verified by enumeration): 97.25% of the initial stake,
// 97.66% of the total amount wagered (raises included).
import { HttpError } from '../../auth.js';
import { registerLabel, registerEdge } from '../../bank.js';
import { stateful } from '../framework.js';
import { hi, shoe, round4 } from './_cards3.js';

export const RD_DECKS = 8;
export const spreadPay = (s) => (s === 1 ? 6 : s === 2 ? 5 : s === 3 ? 3 : 2); // total return multipliers
export const RD_TRIPS = 12;

/** Chance that the third card lands strictly between, given the two dealt cards (shoe composition aware). */
export const betweenChance = (spread, decks = RD_DECKS) => (spread * 4 * decks) / (52 * decks - 2);

/** Exact RTP by enumerating the first two ranks; raise whenever it has positive expectation. */
export function redDogRtp(decks = RD_DECKS) {
  const per = 4 * decks, N = 52 * decks;
  let ret = 0, wagered = 1, raiseFrom = null;
  for (let a = 2; a <= 14; a++) for (let b = 2; b <= 14; b++) {
    const p = a === b ? (per / N) * ((per - 1) / (N - 1)) : (per / N) * (per / (N - 1));
    if (a === b) {
      const t = (per - 2) / (N - 2);
      ret += p * (t * RD_TRIPS + (1 - t));
      continue;
    }
    const s = Math.abs(a - b) - 1;
    if (s === 0) { ret += p; continue; }
    const ev = betweenChance(s, decks) * spreadPay(s);
    if (ev > 1) {
      ret += p * 2 * ev;
      wagered += p;
      raiseFrom = raiseFrom === null ? s : Math.min(raiseFrom, s);
    } else ret += p * ev;
  }
  return { perStake: ret - wagered + 1, perWagered: ret / wagered, raiseFrom };
}
const RTP = redDogRtp();

function drawThird(s) {
  s.dealt = 3;
  const lo = Math.min(hi(s.cards[0]), hi(s.cards[1]));
  const top = Math.max(hi(s.cards[0]), hi(s.cards[1]));
  const c = hi(s.cards[2]);
  const win = c > lo && c < top;
  s.outcome = win ? 'win' : 'lose';
  return { done: true, multiplier: win ? spreadPay(s.spread) : 0 };
}

export default function register(router) {
  registerLabel('reddog', 'Red Dog');
  registerEdge('reddog', round4(1 - RTP.perWagered));

  router.get('/reddog/table', (_req, res) =>
    res.json({
      decks: RD_DECKS,
      pays: { 1: spreadPay(1), 2: spreadPay(2), 3: spreadPay(3), 4: spreadPay(4), trips: RD_TRIPS, consecutive: 1, pair: 1 },
      chance: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, round4(betweenChance(i + 1))])),
      raiseFrom: RTP.raiseFrom,
      rtp: { perStake: round4(RTP.perStake), perWagered: round4(RTP.perWagered) },
    })
  );

  stateful(router, 'reddog', {
    start: (_b, rng) => ({ cards: shoe(rng, RD_DECKS).slice(0, 3), dealt: 2, spread: null, raised: false, outcome: null }),
    afterStart: (s) => {
      const a = hi(s.cards[0]), b = hi(s.cards[1]);
      if (a === b) {
        s.dealt = 3;
        const trips = hi(s.cards[2]) === a;
        s.outcome = trips ? 'trips' : 'pair';
        return { done: true, multiplier: trips ? RD_TRIPS : 1 };
      }
      s.spread = Math.abs(a - b) - 1;
      if (s.spread === 0) {
        s.outcome = 'consecutive';
        return { done: true, multiplier: 1 };
      }
    },
    view: (s, reveal) => ({
      cards: s.cards.slice(0, s.dealt),
      spread: s.spread,
      pays: s.spread ? spreadPay(s.spread) : null,
      chance: s.spread ? round4(betweenChance(s.spread)) : null,
      raised: s.raised,
      outcome: reveal ? s.outcome : null,
    }),
    log: (s) => ({ cards: s.cards.slice(0, s.dealt), spread: s.spread, raised: s.raised, outcome: s.outcome }),
    actions: {
      raise: (s, _b, ctx) => {
        if (s.dealt !== 2 || !s.spread || s.raised) throw new HttpError(400, 'Nothing to raise');
        ctx.debit(s.amount);
        s.raised = true;
        return drawThird(s);
      },
      call: (s) => {
        if (s.dealt !== 2 || !s.spread) throw new HttpError(400, 'Nothing to call');
        return drawThird(s);
      },
    },
  });
}
