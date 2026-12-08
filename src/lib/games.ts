import type { ModelKind } from '@/three/registry';

export type Category = 'cards' | 'table' | 'risk' | 'instant';
export type GameMeta = {
  id: string;
  name: string;
  path: string;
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

const G = (
  id: string, name: string, index: string, cat: Category, model: ModelKind, accent: string, max: string, tagline: string, desc: string, tag?: string, rtp?: string
): GameMeta => ({ id, name, path: `/${id}`, index, cat, model, accent, max, tagline, desc, tag, rtp });

export const ORIGINALS: GameMeta[] = [
  G('mines', 'Mines', '01', 'risk', 'mines', '#ff4d2d', '24 mines', 'Twenty-five tiles. Pick your poison.', 'Reveal gems, dodge bombs, cash out whenever your nerve runs out.', 'Hot'),
  G('crossing', 'Crossing', '02', 'risk', 'crossing', '#ffd23f', '≈160×', 'Hop the highway. Mind the trucks.', 'Every lane survived multiplies your stake. One wrong lane ends it.'),
  G('coinflip', 'Coinflip', '03', 'instant', 'coinflip', '#e6c27a', '1.98×', 'Heads. Tails. Nothing in between.', 'The oldest bet in the book, minted in chrome. 1.98× in a heartbeat.'),
  G('diamonds', 'Diamonds', '04', 'instant', 'diamonds', '#7fd6ff', '100×', 'Five stones. Read the hand.', 'Draw five gems from seven colours — pairs, houses, five of a kind.'),
  G('plinko', 'Plinko', '05', 'instant', 'plinko', '#d4ff3a', '1000×', 'Gravity decides. Edges pay.', 'Drop as many balls as you like through sixteen rows of pegs.'),
  G('limbo', 'Limbo', '06', 'instant', 'limbo', '#ff4d2d', '1,000,000×', 'Name a number. Pray it clears.', 'Set your target, launch, and see if the curve climbs past it.'),
  G('dice', 'Dice', '07', 'instant', 'dice', '#ece8df', '49.5×', 'Slide the odds. Roll the board.', 'Pick a line between 0 and 100 — over or under. You set the risk.'),
  G('wheel', 'Wheel', '08', 'table', 'wheel', '#e6c27a', '49.5×', 'Fifty slices. One pointer.', 'Low, medium or high risk segments on a wheel that never sleeps.'),
  G('crash', 'Crash', '09', 'risk', 'comet', '#ff4d2d', '10,000×', 'Ride the curve. Jump before it breaks.', 'A live multiplier climbs until it crashes. Cash out in time — or set an auto exit.', 'New'),
  G('blackjack', 'Blackjack', '10', 'cards', 'cards', '#ece8df', '2.5×', 'Twenty-one or bust.', 'Dealer stands on 17, blackjack pays 3:2, double on any first two cards.', 'New', '99.4%'),
  G('roulette', 'Roulette', '11', 'table', 'roulette', '#ff4d2d', '36×', 'One zero. Thirty-seven pockets.', 'European single-zero wheel: straight-ups, colours, dozens, columns and more.', 'New', '97.3%'),
  G('tower', 'Tower', '12', 'risk', 'tower', '#d4ff3a', '259,000×', 'Nine floors. Every step a gamble.', 'Climb floor by floor choosing safe tiles. Higher difficulty, steeper climb.', 'New'),
  G('hilo', 'Hi-Lo', '13', 'cards', 'card1', '#b9d6ff', '∞ streak', 'Higher or lower? Call it again.', 'Predict whether the next card beats the last. Chain calls, cash out any time.', 'New'),
  G('videopoker', 'Video Poker', '14', 'cards', 'cards5', '#e6c27a', '800×', 'Jacks or better. Hold and draw.', 'Five cards, one draw. Hold what you like and chase the royal flush.', 'New', '99.5%'),
  G('keno', 'Keno', '15', 'table', 'balls', '#7fd6ff', '10,000×', 'Forty numbers. Ten draws.', 'Pick up to ten numbers and watch the draw. More hits, bigger multipliers.', 'New'),
  G('cases', 'Cases', '16', 'instant', 'crate', '#e6c27a', '1000×', 'Crack it open. See what drops.', 'Four tiers of cases with rarities from scrap to ancient. One spin decides.', 'New'),
  G('pump', 'Pump', '17', 'risk', 'balloon', '#ff4d2d', '2,100×', 'One more pump. Just one more.', 'Inflate the balloon to grow the multiplier. Pop it and the stake is gone.', 'New'),
  G('baccarat', 'Baccarat', '18', 'cards', 'cards', '#ff4d2d', '12×', 'Player, banker or tie.', 'Classic punto banco with pair side bets. Third-card rules played automatically.', 'New', '98.9%'),
  G('scratch', 'Scratch', '19', 'instant', 'ticket', '#d4ff3a', '500×', 'Scratch nine. Match three.', 'Rub off the foil with your cursor — three matching symbols pay the prize.', 'New'),
  G('penalty', 'Penalty', '20', 'risk', 'football', '#ece8df', '240×', 'Pick a corner. Beat the keeper.', 'Up to five kicks. Every goal multiplies the stake; one save ends the run.', 'New'),
  G('darts', 'Darts', '21', 'instant', 'dartboard', '#ff4d2d', '80×', 'Aim for the bull.', 'Pick a risk profile and throw. The ring you land in pays.', 'New'),
  G('sicbo', 'Sic Bo', '22', 'table', 'dice3', '#ece8df', '181×', 'Three dice. A hundred bets.', 'Big, small, totals, doubles and triples on three tumbling dice.', 'New', '97.2%'),
  G('cups', 'Cups', '23', 'instant', 'cups', '#b9d6ff', '4.95×', 'Follow the ball.', 'Two to five cups get shuffled. Find the ball for up to 4.95×.', 'New'),
  G('derby', 'Drone Derby', '24', 'instant', 'drone', '#d4ff3a', '16.5×', 'Six drones. One finish line.', 'Back a drone at fixed odds and watch the race.', 'New'),
  G('dragontiger', 'Dragon Tiger', '25', 'cards', 'card1', '#e6c27a', '12.8×', 'One card each. High card wins.', 'The fastest card game in the house: dragon, tiger or tie.', 'New'),
  G('rps', 'Rock Paper Scissors', '26', 'risk', 'rps', '#d4ff3a', '1,000,000×', 'Beat the house. Double or nothing.', 'Every win doubles the multiplier. Ties replay, one loss ends the streak.', 'New'),
];

export const ORIGINAL_BY_ID = Object.fromEntries(ORIGINALS.map((g) => [g.id, g]));

export const gameLabel = (id: string) => {
  if (id.startsWith('slot:')) return id.slice(5).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return ORIGINAL_BY_ID[id]?.name ?? id;
};
export const gamePath = (id: string) => (id.startsWith('slot:') ? `/slots/${id.slice(5)}` : ORIGINAL_BY_ID[id]?.path ?? '/');
