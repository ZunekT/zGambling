import { HttpError } from '../auth.js';
import { multiBet } from '../bank.js';
import { stateful, floor2 } from './framework.js';

/* ---------------------------------------------------------------- cards */
export const SUITS = ['s', 'h', 'd', 'c'];
export const cardOf = (i) => ({ r: (i % 13) + 1, s: SUITS[Math.floor(i / 13)] });
const drawN = (rng, n) => Array.from({ length: n }, () => cardOf(rng.int(52)));

export function bjValue(cards) {
  let t = 0, aces = 0;
  for (const c of cards) {
    if (c.r === 1) { aces++; t += 11; } else t += Math.min(10, c.r);
  }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { total: t, soft: aces > 0 };
}

/* ---------------------------------------------------------------- blackjack */
export function registerBlackjack(router) {
  const deal = (s) => s.shoe[s.idx++];
  const dealerPlay = (s) => {
    while (bjValue(s.dealer).total < 17) s.dealer.push(deal(s));
  };
  const resolve = (s) => {
    const p = bjValue(s.player).total, d = bjValue(s.dealer).total;
    if (p > 21) return (s.outcome = 'bust'), 0;
    if (d > 21) return (s.outcome = 'dealer_bust'), 2;
    if (p > d) return (s.outcome = 'win'), 2;
    if (p === d) return (s.outcome = 'push'), 1;
    return (s.outcome = 'lose'), 0;
  };
  stateful(router, 'blackjack', {
    start: (_b, rng) => {
      const shoe = drawN(rng, 24);
      const s = { shoe, idx: 0, player: [], dealer: [], doubled: false, outcome: null };
      s.player.push(deal(s)); s.dealer.push(deal(s)); s.player.push(deal(s)); s.dealer.push(deal(s));
      return s;
    },
    afterStart: (s) => {
      const pbj = bjValue(s.player).total === 21, dbj = bjValue(s.dealer).total === 21;
      if (pbj && dbj) return (s.outcome = 'push'), { done: true, multiplier: 1 };
      if (pbj) return (s.outcome = 'blackjack'), { done: true, multiplier: 2.5 };
      if (dbj) return (s.outcome = 'dealer_blackjack'), { done: true, multiplier: 0 };
    },
    view: (s, reveal) => ({
      player: s.player,
      dealer: reveal ? s.dealer : [s.dealer[0], null],
      playerTotal: bjValue(s.player),
      dealerTotal: reveal ? bjValue(s.dealer) : bjValue([s.dealer[0]]),
      canDouble: !reveal && s.player.length === 2 && !s.doubled,
      doubled: s.doubled,
      outcome: reveal ? s.outcome : null,
    }),
    log: (s) => ({ player: s.player, dealer: s.dealer, outcome: s.outcome }),
    actions: {
      hit: (s) => {
        s.player.push(deal(s));
        const t = bjValue(s.player).total;
        if (t > 21) return (s.outcome = 'bust'), { done: true, multiplier: 0 };
        if (t === 21) { dealerPlay(s); return { done: true, multiplier: resolve(s) }; }
      },
      stand: (s) => {
        dealerPlay(s);
        return { done: true, multiplier: resolve(s) };
      },
      double: (s, _b, ctx) => {
        if (s.player.length !== 2 || s.doubled) throw new HttpError(400, 'You can only double on your first two cards');
        ctx.debit(s.amount);
        s.doubled = true;
        s.player.push(deal(s));
        if (bjValue(s.player).total > 21) return (s.outcome = 'bust'), { done: true, multiplier: 0 };
        dealerPlay(s);
        return { done: true, multiplier: resolve(s) };
      },
    },
  });
}

/* ---------------------------------------------------------------- hi-lo */
export function hiloOdds(r) {
  if (r === 1) return { hi: { p: 12 / 13, label: 'Higher' }, lo: { p: 1 / 13, label: 'Same' } };
  if (r === 13) return { hi: { p: 1 / 13, label: 'Same' }, lo: { p: 12 / 13, label: 'Lower' } };
  return { hi: { p: (14 - r) / 13, label: 'Higher or same' }, lo: { p: r / 13, label: 'Lower or same' } };
}
const hiloHit = (cur, next, dir) => {
  if (cur === 1) return dir === 'hi' ? next > 1 : next === 1;
  if (cur === 13) return dir === 'lo' ? next < 13 : next === 13;
  return dir === 'hi' ? next >= cur : next <= cur;
};
export function registerHilo(router) {
  const mult = (s) => (s.steps ? floor2(0.99 * s.prod) : 1);
  stateful(router, 'hilo', {
    start: (_b, rng) => {
      const deck = drawN(rng, 80);
      return { deck, idx: 1, current: deck[0], prod: 1, steps: 0, skips: 0, history: [{ card: deck[0], guess: 'start', ok: true }] };
    },
    view: (s, reveal) => {
      const o = hiloOdds(s.current.r);
      return {
        current: s.current,
        history: s.history.slice(-24),
        steps: s.steps,
        multiplier: reveal ? undefined : mult(s),
        options: {
          hi: { ...o.hi, mult: floor2(0.99 * s.prod / o.hi.p) },
          lo: { ...o.lo, mult: floor2(0.99 * s.prod / o.lo.p) },
        },
        lost: reveal ? s.lost ?? false : false,
      };
    },
    log: (s) => ({ steps: s.steps, history: s.history.length }),
    actions: {
      guess: (s, body) => {
        const dir = body.dir === 'lo' ? 'lo' : 'hi';
        const o = hiloOdds(s.current.r)[dir];
        const next = s.deck[s.idx++];
        const ok = hiloHit(s.current.r, next.r, dir);
        s.history.push({ card: next, guess: dir, ok });
        s.current = next;
        if (!ok) return (s.lost = true), { done: true, multiplier: 0 };
        s.prod /= o.p;
        s.steps++;
        if (s.idx >= s.deck.length - 1) return { done: true, multiplier: mult(s) };
      },
      skip: (s) => {
        if (s.skips >= 40) throw new HttpError(400, 'Skip limit reached');
        const next = s.deck[s.idx++];
        s.skips++;
        s.history.push({ card: next, guess: 'skip', ok: true });
        s.current = next;
        if (s.idx >= s.deck.length - 1) return { done: true, multiplier: mult(s) };
      },
      cashout: (s) => {
        if (!s.steps) throw new HttpError(400, 'Make at least one correct call');
        return { done: true, multiplier: mult(s) };
      },
    },
  });
}

/* ---------------------------------------------------------------- video poker (jacks or better) */
export const VP_PAYS = { royal: 800, straightFlush: 50, four: 25, fullHouse: 9, flush: 6, straight: 4, three: 3, twoPair: 2, jacks: 1, none: 0 };
export function pokerHand(cards) {
  const ranks = cards.map((c) => c.r).sort((a, b) => a - b);
  const counts = Object.values(ranks.reduce((m, r) => ((m[r] = (m[r] || 0) + 1), m), {})).sort((a, b) => b - a);
  const flush = cards.every((c) => c.s === cards[0].s);
  const uniq = [...new Set(ranks)];
  let straight = false, royalish = false;
  if (uniq.length === 5) {
    if (ranks[4] - ranks[0] === 4) straight = true;
    if (ranks.join() === '1,10,11,12,13') straight = royalish = true;
  }
  if (straight && flush) return royalish ? 'royal' : 'straightFlush';
  if (counts[0] === 4) return 'four';
  if (counts[0] === 3 && counts[1] === 2) return 'fullHouse';
  if (flush) return 'flush';
  if (straight) return 'straight';
  if (counts[0] === 3) return 'three';
  if (counts[0] === 2 && counts[1] === 2) return 'twoPair';
  if (counts[0] === 2) {
    const pr = Number(Object.entries(ranks.reduce((m, r) => ((m[r] = (m[r] || 0) + 1), m), {})).find(([, n]) => n === 2)[0]);
    if (pr === 1 || pr >= 11) return 'jacks';
  }
  return 'none';
}
export function registerVideoPoker(router) {
  stateful(router, 'videopoker', {
    start: (_b, rng) => {
      const deck = rng.shuffle(52).map(cardOf);
      return { deck, hand: deck.slice(0, 5), final: null };
    },
    view: (s, reveal) => ({ cards: s.final ?? s.hand, hand: pokerHand(s.final ?? s.hand), drawn: !!s.final, pays: VP_PAYS, revealed: reveal }),
    log: (s) => ({ hand: pokerHand(s.final ?? s.hand) }),
    actions: {
      draw: (s, body) => {
        const hold = Array.isArray(body.hold) ? body.hold.slice(0, 5).map(Boolean) : [];
        let k = 5;
        s.final = s.hand.map((c, i) => (hold[i] ? c : s.deck[k++]));
        return { done: true, multiplier: VP_PAYS[pokerHand(s.final)] };
      },
    },
  });
}

/* ---------------------------------------------------------------- baccarat */
const bacVal = (c) => (c.r >= 10 ? 0 : c.r);
const bacTotal = (cs) => cs.reduce((t, c) => t + bacVal(c), 0) % 10;
export function playBaccarat(rng) {
  const d = () => cardOf(rng.int(52));
  const P = [d()], B = [d()];
  P.push(d());
  B.push(d());
  let p = bacTotal(P), b = bacTotal(B);
  if (p < 8 && b < 8) {
    let third = null;
    if (p <= 5) {
      third = d();
      P.push(third);
      p = bacTotal(P);
    }
    let bankerDraws;
    if (!third) bankerDraws = b <= 5;
    else {
      const t = bacVal(third);
      bankerDraws = b <= 2 || (b === 3 && t !== 8) || (b === 4 && t >= 2 && t <= 7) || (b === 5 && t >= 4 && t <= 7) || (b === 6 && (t === 6 || t === 7));
    }
    if (bankerDraws) {
      B.push(d());
      b = bacTotal(B);
    }
  }
  return { player: P, banker: B, playerTotal: p, bankerTotal: b, winner: p > b ? 'player' : b > p ? 'banker' : 'tie' };
}
export const BAC_PAYS = { player: 2, banker: 1.95, tie: 9, pPair: 12, bPair: 12 };
export function registerBaccarat(router) {
  router.post('/baccarat', (req, res) => {
    res.json(
      multiBet(req.user, 'baccarat', req.body.bets, (k) => k in BAC_PAYS, (rng) => {
        const r = playBaccarat(rng);
        const pays = { player: 0, banker: 0, tie: 0, pPair: 0, bPair: 0 };
        if (r.winner === 'tie') { pays.tie = BAC_PAYS.tie; pays.player = 1; pays.banker = 1; }
        else pays[r.winner] = BAC_PAYS[r.winner];
        if (r.player[0].r === r.player[1].r) pays.pPair = BAC_PAYS.pPair;
        if (r.banker[0].r === r.banker[1].r) pays.bPair = BAC_PAYS.bPair;
        return { ...r, pays };
      })
    );
  });
}

/* ---------------------------------------------------------------- dragon tiger */
export const DT_PAYS = { dragon: 1.98, tiger: 1.98, tie: 12.8 };
export function registerDragonTiger(router) {
  router.post('/dragontiger', (req, res) => {
    res.json(
      multiBet(req.user, 'dragontiger', req.body.bets, (k) => k in DT_PAYS, (rng) => {
        const dragon = cardOf(rng.int(52)), tiger = cardOf(rng.int(52));
        const winner = dragon.r > tiger.r ? 'dragon' : tiger.r > dragon.r ? 'tiger' : 'tie';
        const pays = winner === 'tie' ? { dragon: 1, tiger: 1, tie: DT_PAYS.tie } : { [winner]: DT_PAYS[winner] };
        return { dragon, tiger, winner, pays };
      })
    );
  });
}

