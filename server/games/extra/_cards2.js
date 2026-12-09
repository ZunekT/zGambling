/*
 * Card room I — shared rules for Three Card Poker, Casino Hold'em and Deuces Wild.
 * Pure functions only (no database, no bank): the game routes and the offline RTP scripts use the very same code.
 * Cards are { r: 1 (ace) … 13 (king), s: 's' | 'h' | 'd' | 'c' }, exactly like games/cards.js.
 */

export const SUITS = ['s', 'h', 'd', 'c'];
export const cardOf = (i) => ({ r: (i % 13) + 1, s: SUITS[Math.floor(i / 13)] });
/** The whole 52-card deck in provably-fair order (Fisher–Yates over the round's RNG). Cards are dealt from the top, never replaced. */
export const shuffledDeck = (rng) => rng.shuffle(52).map(cardOf);
/** Ranking value, ace high. */
export const hi = (c) => (c.r === 1 ? 14 : c.r);

const WORD = ['', 'Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
const MANY = ['', 'Aces', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'];
const SHORT = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

/* ================================================================ three card poker */

/** Low → high. A-2-3 is a straight (the lowest one), Q-K-A the highest; K-A-2 is not a straight. */
export const TC_CATS = ['high', 'pair', 'flush', 'straight', 'trips', 'straightFlush'];
export const TC_NAMES = { straightFlush: 'Straight flush', trips: 'Three of a kind', straight: 'Straight', flush: 'Flush', pair: 'Pair', high: 'High card' };
/** Pair Plus pays on the player's own three cards, whatever the dealer holds (X to 1). */
export const PAIR_PLUS = { straightFlush: 40, trips: 30, straight: 6, flush: 4, pair: 1 };
/** Ante bonus, paid whenever the player plays, win or lose against the dealer (X to 1). */
export const ANTE_BONUS = { straightFlush: 5, trips: 4, straight: 1 };

export function eval3(cards) {
  const v = cards.map(hi).sort((a, b) => b - a);
  const flush = cards[0].s === cards[1].s && cards[1].s === cards[2].s;
  let straight = false;
  let top = v[0];
  if (v[0] - v[1] === 1 && v[1] - v[2] === 1) straight = true;
  else if (v[0] === 14 && v[1] === 3 && v[2] === 2) {
    straight = true;
    top = 3;
  }
  let cat, ranks;
  if (straight && flush) (cat = 'straightFlush'), (ranks = [top]);
  else if (v[0] === v[2]) (cat = 'trips'), (ranks = [v[0]]);
  else if (straight) (cat = 'straight'), (ranks = [top]);
  else if (flush) (cat = 'flush'), (ranks = v);
  else if (v[0] === v[1]) (cat = 'pair'), (ranks = [v[0], v[2]]);
  else if (v[1] === v[2]) (cat = 'pair'), (ranks = [v[1], v[0]]);
  else (cat = 'high'), (ranks = v);
  let score = TC_CATS.indexOf(cat);
  for (let i = 0; i < 3; i++) score = score * 15 + (ranks[i] ?? 0);
  const label = {
    straightFlush: top === 14 ? 'Mini royal' : `${WORD[top]}-high straight flush`,
    trips: `Three ${MANY[v[0]]}`,
    straight: `${WORD[top]}-high straight`,
    flush: `${WORD[v[0]]}-high flush`,
    pair: `Pair of ${MANY[ranks[0]]}`,
    high: `${WORD[v[0]]} high`,
  }[cat];
  return { cat, score, ranks, label, short: v.map((x) => SHORT[x]).join('-') };
}

/** The dealer needs queen high or better to open. */
export const tcQualifies = (h) => h.cat !== 'high' || h.ranks[0] >= 12;
/** Optimal play/fold rule: play Q-6-4 or better, fold anything lower. */
export function tcShouldPlay(h) {
  if (h.cat !== 'high') return true;
  const [a, b, c] = h.ranks;
  return a > 12 || (a === 12 && (b > 6 || (b === 6 && c >= 4)));
}

/**
 * Settles a Three Card Poker hand. Amounts in cents (any unit works — every payout is a whole multiple of its bet).
 * s = { ante, pp, play, folded, player: [3 cards], dealer: [3 cards] }  ->  returned amounts per bet (stake included).
 */
export function settleThreeCard(s) {
  const player = eval3(s.player);
  const dealer = eval3(s.dealer);
  const qualifies = tcQualifies(dealer);
  const lines = { ante: 0, play: 0, bonus: 0, pairPlus: 0 };
  let outcome = 'fold';
  if (!s.folded) {
    if (!qualifies) {
      outcome = 'noqualify';
      lines.ante = 2 * s.ante;
      lines.play = s.play;
    } else if (player.score > dealer.score) {
      outcome = 'win';
      lines.ante = 2 * s.ante;
      lines.play = 2 * s.play;
    } else if (player.score === dealer.score) {
      outcome = 'push';
      lines.ante = s.ante;
      lines.play = s.play;
    } else outcome = 'lose';
    lines.bonus = (ANTE_BONUS[player.cat] ?? 0) * s.ante;
  }
  if (s.pp > 0 && PAIR_PLUS[player.cat]) lines.pairPlus = (PAIR_PLUS[player.cat] + 1) * s.pp;
  const total = lines.ante + lines.play + lines.bonus + lines.pairPlus;
  return { player, dealer, qualifies, outcome, lines, total };
}

/* ================================================================ five-card poker (best of 5–7 cards) */

export const PK_CATS = ['high', 'pair', 'twoPair', 'trips', 'straight', 'flush', 'fullHouse', 'quads', 'straightFlush', 'royal'];
export const PK_NAMES = {
  royal: 'Royal flush', straightFlush: 'Straight flush', quads: 'Four of a kind', fullHouse: 'Full house', flush: 'Flush',
  straight: 'Straight', trips: 'Three of a kind', twoPair: 'Two pair', pair: 'Pair', high: 'High card',
};

/** Highest straight in a bitmask of values (bit v = value v present), ace also playing low. 0 if none. */
function topStraight(mask) {
  if (mask & (1 << 14)) mask |= 1 << 1;
  for (let t = 14; t >= 5; t--) if (((mask >> (t - 4)) & 31) === 31) return t;
  return 0;
}

/**
 * Best five-card hand out of 5–7 cards, with full kicker comparison.
 * Returns { cat, rank, ranks, score, best, label } — `score` compares hands (higher wins, equal = tie),
 * `best` lists the indices (into `cards`) of the five cards that make the hand.
 */
export function bestHand(cards) {
  const cnt = new Array(15).fill(0);
  const suitCount = { s: 0, h: 0, d: 0, c: 0 };
  const suitMask = { s: 0, h: 0, d: 0, c: 0 };
  let mask = 0;
  for (const c of cards) {
    const v = hi(c);
    cnt[v]++;
    suitCount[c.s]++;
    suitMask[c.s] |= 1 << v;
    mask |= 1 << v;
  }
  let flushSuit = null;
  for (const s of SUITS) if (suitCount[s] >= 5) flushSuit = s;

  let cat = null;
  let ranks = [];
  if (flushSuit) {
    const t = topStraight(suitMask[flushSuit]);
    if (t) (cat = t === 14 ? 'royal' : 'straightFlush'), (ranks = [t]);
  }
  if (!cat) {
    const quads = [], trips = [], pairs = [], singles = [];
    for (let v = 14; v >= 2; v--) {
      if (cnt[v] === 4) quads.push(v);
      else if (cnt[v] === 3) trips.push(v);
      else if (cnt[v] === 2) pairs.push(v);
      else if (cnt[v] === 1) singles.push(v);
    }
    if (quads.length) {
      let k = 0;
      for (let v = 14; v >= 2 && !k; v--) if (v !== quads[0] && cnt[v]) k = v;
      (cat = 'quads'), (ranks = [quads[0], k]);
    } else if (trips.length && (trips.length > 1 || pairs.length)) {
      (cat = 'fullHouse'), (ranks = [trips[0], Math.max(trips[1] ?? 0, pairs[0] ?? 0)]);
    } else if (flushSuit) {
      for (let v = 14; v >= 2 && ranks.length < 5; v--) if (suitMask[flushSuit] & (1 << v)) ranks.push(v);
      cat = 'flush';
    } else {
      const t = topStraight(mask);
      if (t) (cat = 'straight'), (ranks = [t]);
      else if (trips.length) (cat = 'trips'), (ranks = [trips[0], ...singles.slice(0, 2)]);
      else if (pairs.length >= 2) {
        const rest = [...pairs.slice(2), ...singles].sort((a, b) => b - a);
        (cat = 'twoPair'), (ranks = [pairs[0], pairs[1], rest[0]]);
      } else if (pairs.length) (cat = 'pair'), (ranks = [pairs[0], ...singles.slice(0, 3)]);
      else (cat = 'high'), (ranks = singles.slice(0, 5));
    }
  }

  const rank = PK_CATS.indexOf(cat);
  let score = rank;
  for (let i = 0; i < 5; i++) score = score * 15 + (ranks[i] ?? 0);

  // which five cards make the hand
  const want = [];
  const run = (suit) => {
    for (let k = 0; k < 5; k++) want.push([ranks[0] - k === 1 ? 14 : ranks[0] - k, suit]);
  };
  const times = (v, n) => {
    for (let k = 0; k < n; k++) want.push([v, null]);
  };
  if (cat === 'royal' || cat === 'straightFlush') run(flushSuit);
  else if (cat === 'straight') run(null);
  else if (cat === 'flush') ranks.forEach((v) => want.push([v, flushSuit]));
  else if (cat === 'quads') times(ranks[0], 4), times(ranks[1], 1);
  else if (cat === 'fullHouse') times(ranks[0], 3), times(ranks[1], 2);
  else if (cat === 'trips') times(ranks[0], 3), ranks.slice(1).forEach((v) => times(v, 1));
  else if (cat === 'twoPair') times(ranks[0], 2), times(ranks[1], 2), times(ranks[2], 1);
  else if (cat === 'pair') times(ranks[0], 2), ranks.slice(1).forEach((v) => times(v, 1));
  else ranks.forEach((v) => times(v, 1));
  const best = [];
  for (const [v, suit] of want) {
    const i = cards.findIndex((c, j) => !best.includes(j) && hi(c) === v && (!suit || c.s === suit));
    best.push(i);
  }

  const [a, b] = ranks;
  const label = {
    royal: 'Royal flush',
    straightFlush: `${WORD[a]}-high straight flush`,
    quads: `Four ${MANY[a]}`,
    fullHouse: `${MANY[a]} full of ${MANY[b]}`,
    flush: `${WORD[a]}-high flush`,
    straight: `${WORD[a]}-high straight`,
    trips: `Three ${MANY[a]}`,
    twoPair: `${MANY[a]} and ${MANY[b]}`,
    pair: `Pair of ${MANY[a]}`,
    high: `${WORD[a]} high`,
  }[cat];
  return { cat, rank, ranks, score, best, label };
}

/* ================================================================ casino hold'em */

/** Ante pays (X to 1) by the player's final hand; anything from a straight down pays even money. */
export const HOLDEM_ANTE = { royal: 100, straightFlush: 20, quads: 10, fullHouse: 3, flush: 2, straight: 1, trips: 1, twoPair: 1, pair: 1, high: 1 };
/** Dealer needs a pair of fours or better (best five of seven). */
export const holdemQualifies = (h) => h.rank > 1 || (h.rank === 1 && h.ranks[0] >= 4);

/**
 * Settles a Casino Hold'em hand. s = { ante, call, folded, player: [2], dealer: [2], board: [5] } (cents).
 * Call bet is 2× ante. Not qualified: ante pays the table, call pushes. Qualified: win = ante table + call 1:1, tie pushes, loss loses both.
 */
export function settleHoldem(s) {
  const player = bestHand([...s.player, ...s.board]);
  const dealer = bestHand([...s.dealer, ...s.board]);
  const qualifies = holdemQualifies(dealer);
  const lines = { ante: 0, call: 0 };
  const antePay = HOLDEM_ANTE[player.cat];
  let outcome = 'fold';
  if (!s.folded) {
    if (!qualifies) {
      outcome = 'noqualify';
      lines.ante = s.ante * (1 + antePay);
      lines.call = s.call;
    } else if (player.score > dealer.score) {
      outcome = 'win';
      lines.ante = s.ante * (1 + antePay);
      lines.call = 2 * s.call;
    } else if (player.score === dealer.score) {
      outcome = 'push';
      lines.ante = s.ante;
      lines.call = s.call;
    } else outcome = 'lose';
  }
  return { player, dealer, qualifies, outcome, lines, total: lines.ante + lines.call, antePay };
}

/* ================================================================ deuces wild */

/** Multiples of the stake (returned, stake included). */
export const DW_PAYS = {
  naturalRoyal: 800, fourDeuces: 200, wildRoyal: 25, fiveKind: 16, straightFlush: 10,
  fourKind: 4, fullHouse: 4, flush: 3, straight: 2, threeKind: 1, none: 0,
};
export const DW_NAMES = {
  naturalRoyal: 'Natural royal flush', fourDeuces: 'Four deuces', wildRoyal: 'Wild royal flush', fiveKind: 'Five of a kind',
  straightFlush: 'Straight flush', fourKind: 'Four of a kind', fullHouse: 'Full house', flush: 'Flush', straight: 'Straight',
  threeKind: 'Three of a kind', none: 'No win',
};

/** Best paying hand for five cards where every 2 is wild. */
export function deucesHand(cards) {
  let wild = 0;
  const nat = [];
  for (const c of cards) (c.r === 2 ? wild++ : nat.push(c));
  if (wild === 4) return 'fourDeuces';
  const cnt = {};
  for (const c of nat) cnt[c.r] = (cnt[c.r] || 0) + 1;
  const counts = Object.values(cnt).sort((a, b) => b - a);
  const flush = nat.every((c) => c.s === nat[0].s);
  let straight = false;
  if (counts.length === nat.length) {
    // distinct naturals fit in a five-wide window (ace high or low); the wilds fill the gaps
    const up = nat.map(hi), low = nat.map((c) => c.r);
    straight = Math.max(...up) - Math.min(...up) <= 4 || Math.max(...low) - Math.min(...low) <= 4;
  }
  const royalRanks = nat.every((c) => c.r === 1 || c.r >= 10);
  const n = wild + counts[0];
  if (flush && straight && royalRanks) return wild ? 'wildRoyal' : 'naturalRoyal';
  if (n >= 5) return 'fiveKind';
  if (flush && straight) return 'straightFlush';
  if (n >= 4) return 'fourKind';
  if ((wild === 0 && counts[0] === 3 && counts[1] === 2) || (wild === 1 && counts[0] === 2 && counts[1] === 2)) return 'fullHouse';
  if (flush) return 'flush';
  if (straight) return 'straight';
  if (n >= 3) return 'threeKind';
  return 'none';
}
