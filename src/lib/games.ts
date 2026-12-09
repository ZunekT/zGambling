import type { ModelKind } from '@/three/registry';

export type Category = 'cards' | 'table' | 'risk' | 'instant';
export type GameMeta = {
  id: string;
  name: string;
  path: string;
  /** page component file in src/pages/games (without .tsx) */
  page: string;
  index: string;
  tagline: string;
  desc: string;
  max: string;
  model: ModelKind;
  accent: string;
  cat: Category;
  tag?: string;
  rtp?: string;
};

export const CATEGORY_LABEL: Record<Category, string> = { cards: 'Card room', table: 'Table games', risk: 'Cash-out', instant: 'Instant' };

const PAGE: Record<string, string> = {
  videopoker: 'VideoPoker', sicbo: 'SicBo', dragontiger: 'DragonTiger', threecard: 'ThreeCard', reddog: 'RedDog', andarbahar: 'AndarBahar',
  moneywheel: 'MoneyWheel', luckyseven: 'LuckySeven', dicepoker: 'DicePoker', deepcast: 'DeepCast',
};
const pageOf = (id: string) => PAGE[id] ?? id[0].toUpperCase() + id.slice(1);

const G = (
  id: string, name: string, index: string, cat: Category, model: ModelKind, accent: string, max: string, tagline: string, desc: string, tag?: string, rtp?: string
): GameMeta => ({ id, name, path: `/${id}`, page: pageOf(id), index, cat, model, accent, max, tagline, desc, tag, rtp });

export const ORIGINALS: GameMeta[] = [
  G('mines', 'Mines', '01', 'risk', 'mines', '#ff4d2d', '24 mines', 'Twenty-five tiles. Pick your poison.', 'Reveal gems, dodge bombs, cash out whenever your nerve runs out.', 'Hot'),
  G('crossing', 'Crossing', '02', 'risk', 'crossing', '#ffd23f', '≈160×', 'Hop the highway. Mind the trucks.', 'Every lane survived multiplies your stake. One wrong lane ends it.'),
  G('coinflip', 'Coinflip', '03', 'instant', 'coinflip', '#e6c27a', '1.98×', 'Heads. Tails. Nothing in between.', 'The oldest bet in the book, minted in chrome. 1.98× in a heartbeat.'),
  G('diamonds', 'Diamonds', '04', 'instant', 'diamonds', '#7fd6ff', '100×', 'Five stones. Read the hand.', 'Draw five gems from seven colours — pairs, houses, five of a kind.'),
  G('plinko', 'Plinko', '05', 'instant', 'plinko', '#d4ff3a', '1000×', 'Gravity decides. Edges pay.', 'Drop as many balls as you like through sixteen rows of pegs.'),
  G('limbo', 'Limbo', '06', 'instant', 'limbo', '#ff4d2d', '1,000,000×', 'Name a number. Pray it clears.', 'Set your target, launch, and see if the curve climbs past it.'),
  G('dice', 'Dice', '07', 'instant', 'dice', '#ece8df', '49.5×', 'Slide the odds. Roll the board.', 'Pick a line between 0 and 100 — over or under. You set the risk.'),
  G('wheel', 'Wheel', '08', 'table', 'wheel', '#e6c27a', '49.5×', 'Fifty slices. One pointer.', 'Low, medium or high risk segments on a wheel that never sleeps.'),
  G('crash', 'Crash', '09', 'risk', 'comet', '#ff4d2d', '10,000×', 'Ride the curve. Jump before it breaks.', 'A live multiplier climbs until it crashes. Cash out in time — or set an auto exit.'),
  G('blackjack', 'Blackjack', '10', 'cards', 'cards', '#ece8df', '2.5×', 'Twenty-one or bust.', 'Dealer stands on 17, blackjack pays 3:2, double on any first two cards.', undefined, '99.4%'),
  G('roulette', 'Roulette', '11', 'table', 'roulette', '#ff4d2d', '36×', 'One zero. Thirty-seven pockets.', 'European single-zero wheel: straight-ups, colours, dozens, columns and more.', undefined, '97.3%'),
  G('tower', 'Tower', '12', 'risk', 'tower', '#d4ff3a', '259,000×', 'Nine floors. Every step a gamble.', 'Climb floor by floor choosing safe tiles. Higher difficulty, steeper climb.'),
  G('hilo', 'Hi-Lo', '13', 'cards', 'card1', '#b9d6ff', '∞ streak', 'Higher or lower? Call it again.', 'Predict whether the next card beats the last. Chain calls, cash out any time.'),
  G('videopoker', 'Video Poker', '14', 'cards', 'cards5', '#e6c27a', '800×', 'Jacks or better. Hold and draw.', 'Five cards, one draw. Hold what you like and chase the royal flush.', undefined, '99.5%'),
  G('keno', 'Keno', '15', 'table', 'balls', '#7fd6ff', '10,000×', 'Forty numbers. Ten draws.', 'Pick up to ten numbers and watch the draw. More hits, bigger multipliers.'),
  G('cases', 'Cases', '16', 'instant', 'crate', '#e6c27a', '1000×', 'Crack it open. See what drops.', 'Four tiers of cases with rarities from scrap to ancient. One spin decides.'),
  G('pump', 'Pump', '17', 'risk', 'balloon', '#ff4d2d', '2,100×', 'One more pump. Just one more.', 'Inflate the balloon to grow the multiplier. Pop it and the stake is gone.'),
  G('baccarat', 'Baccarat', '18', 'cards', 'cards', '#ff4d2d', '12×', 'Player, banker or tie.', 'Classic punto banco with pair side bets. Third-card rules played automatically.', undefined, '98.9%'),
  G('scratch', 'Scratch', '19', 'instant', 'ticket', '#d4ff3a', '500×', 'Scratch nine. Match three.', 'Rub off the foil with your cursor — three matching symbols pay the prize.'),
  G('penalty', 'Penalty', '20', 'risk', 'football', '#ece8df', '240×', 'Pick a corner. Beat the keeper.', 'Up to five kicks. Every goal multiplies the stake; one save ends the run.'),
  G('darts', 'Darts', '21', 'instant', 'dartboard', '#ff4d2d', '80×', 'Aim for the bull.', 'Pick a risk profile and throw. The ring you land in pays.'),
  G('sicbo', 'Sic Bo', '22', 'table', 'dice3', '#ece8df', '181×', 'Three dice. A hundred bets.', 'Big, small, totals, doubles and triples on three tumbling dice.', undefined, '97.2%'),
  G('cups', 'Cups', '23', 'instant', 'cups', '#b9d6ff', '4.95×', 'Follow the ball.', 'Two to five cups get shuffled. Find the ball for up to 4.95×.'),
  G('derby', 'Drone Derby', '24', 'instant', 'drone', '#d4ff3a', '16.5×', 'Six drones. One finish line.', 'Back a drone at fixed odds and watch the race.'),
  G('dragontiger', 'Dragon Tiger', '25', 'cards', 'card1', '#e6c27a', '12.8×', 'One card each. High card wins.', 'The fastest card game in the house: dragon, tiger or tie.'),
  G('rps', 'Rock Paper Scissors', '26', 'risk', 'rps', '#d4ff3a', '1,000,000×', 'Beat the house. Double or nothing.', 'Every win doubles the multiplier. Ties replay, one loss ends the streak.'),
  G('threecard', 'Three Card Poker', '27', 'cards', 'threecard', '#e6c27a', '41×', 'Three cards. Play or fold.', 'Ante against the dealer, add Pair Plus on your own hand. Straight flushes pay the most.', 'New', '97.7%'),
  G('holdem', "Casino Hold'em", '28', 'cards', 'holdem', '#d4ff3a', '101×', 'Two cards, a flop, one decision.', 'See your hole cards and the flop, then call or fold. The dealer needs a pair of fours to qualify.', 'New', '97.8%'),
  G('war', 'Casino War', '29', 'cards', 'war', '#ff4d2d', '16.8×', 'High card takes it.', 'One card each. Higher wins, ties go to war — or back the tie for 10 to 1.', 'New', '98.8%'),
  G('reddog', 'Red Dog', '30', 'cards', 'reddog', '#ff4d2d', '12×', 'Will the third card land in between?', 'Two cards set the spread. The narrower the gap, the bigger the payout when the third card splits it.', 'New', '97.3%'),
  G('andarbahar', 'Andar Bahar', '31', 'cards', 'andarbahar', '#e6c27a', '124×', "Find the joker's twin.", 'A joker card is turned. Cards fall left and right until one matches it — call the side.', 'New', '97.9%'),
  G('deuces', 'Deuces Wild', '32', 'cards', 'deuces', '#b9d6ff', '800×', 'Every two is wild.', 'Video poker where every deuce is a joker. Five of a kind, wild royals and the natural royal.', 'New', '99.7%'),
  G('craps', 'Craps', '33', 'table', 'craps', '#d4ff3a', '35.64×', 'Come out rolling.', 'Pass line, don\'t pass, field and one-roll props on two dice. The shooter rolls until it is settled.', 'New', '98.6%'),
  G('moneywheel', 'Money Wheel', '34', 'table', 'moneywheel', '#e6c27a', '52.9×', 'Fifty-four slots. Six prizes.', 'Back any prize tier on a big vertical wheel. The flapper decides which pocket pays — from 2.2× to 52.9×.', 'New', '97.8%'),
  G('luckyseven', 'Lucky Seven', '35', 'table', 'luckyseven', '#ece8df', '5.94×', 'Under, over or right on seven.', 'Two dice: under, over or exactly seven, doubles, odd or even — every bet at 99%.', 'New', '99%'),
  G('bingo', 'Bingo', '36', 'table', 'bingo', '#7fd6ff', '2,500×', 'Thirty, forty or fifty balls. One card.', 'A five-by-five card against the draw. The more lines you complete, the bigger the payout — fewer balls, richer table.', 'New', '99%'),
  G('dicepoker', 'Dice Poker', '37', 'table', 'dicepoker', '#ece8df', '16×', 'Five dice. One re-roll.', 'Roll five dice, hold the keepers and roll again. Five of a kind pays 16×.', 'New', '99%'),
  G('oracle', 'Oracle', '38', 'instant', 'oracle', '#b69cff', '1000×', 'Three cards decide your fate.', 'Turn three cards. Their multipliers multiply — a bad omen can still be saved by a good one.', 'New'),
  G('booster', 'Booster', '39', 'instant', 'booster', '#d4ff3a', '500×', 'Rip a pack of five.', 'Every card in the pack carries a multiplier. Holographic rarities pay the most.', 'New'),
  G('glide', 'Glide', '40', 'instant', 'glide', '#7fd6ff', '1000×', 'The strip stops where it wants.', 'Pick a target and send the multiplier strip flying. If it stops at or above your number, you win.', 'New'),
  G('vault', 'Vault', '41', 'risk', 'vault', '#e6c27a', '15,468×', 'Crack the code dial by dial.', 'Every dial hides alarms. Pick a safe digit to move on and multiply — trip an alarm and the vault seals.', 'New'),
  G('hoops', 'Hoops', '42', 'instant', 'hoops', '#ff4d2d', '100×', 'Pick your range. Take the shot.', 'From a layup to a blindfolded heave: the further out, the bigger the payout when it drops.', 'New'),
  G('bowling', 'Bowling', '43', 'instant', 'bowling', '#ece8df', '50×', 'One roll. Ten pins.', 'Choose your lane risk and roll. Pins knocked down set the multiplier — a strike pays the most.', 'New'),
  G('deepcast', 'Deep Cast', '44', 'instant', 'deepcast', '#7fd6ff', '1000×', 'Drop a line into the dark.', 'Choose your bait and cast. The deeper the water, the rarer — and richer — the catch.', 'New'),
];

export const ORIGINAL_BY_ID = Object.fromEntries(ORIGINALS.map((g) => [g.id, g]));

export const gameLabel = (id: string) => {
  if (id.startsWith('slot:')) return id.slice(5).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return ORIGINAL_BY_ID[id]?.name ?? id;
};
export const gamePath = (id: string) => (id.startsWith('slot:') ? `/slots/${id.slice(5)}` : ORIGINAL_BY_ID[id]?.path ?? '/');
