import type { ModelKind } from '@/three/models';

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
  tag?: string;
};

export const ORIGINALS: GameMeta[] = [
  { id: 'mines', name: 'Mines', path: '/mines', index: '01', tagline: 'Twenty-five tiles. Pick your poison.', desc: 'Reveal gems, dodge bombs, cash out whenever your nerve runs out.', max: '24 mines', model: 'mines', accent: '#ff4d2d', tag: 'Hot' },
  { id: 'crossing', name: 'Crossing', path: '/crossing', index: '02', tagline: 'Hop the highway. Mind the trucks.', desc: 'Every lane survived multiplies your stake. One wrong lane ends it.', max: '≈160×', model: 'crossing', accent: '#ffd23f', tag: 'New' },
  { id: 'coinflip', name: 'Coinflip', path: '/coinflip', index: '03', tagline: 'Heads. Tails. Nothing in between.', desc: 'The oldest bet in the book, minted in chrome. 1.98× in a heartbeat.', max: '1.98×', model: 'coinflip', accent: '#e6c27a' },
  { id: 'diamonds', name: 'Diamonds', path: '/diamonds', index: '04', tagline: 'Five stones. Read the hand.', desc: 'Draw five gems from seven colours — pairs, houses, five of a kind.', max: '100×', model: 'diamonds', accent: '#7fd6ff' },
  { id: 'plinko', name: 'Plinko', path: '/plinko', index: '05', tagline: 'Gravity decides. Edges pay.', desc: 'Drop as many balls as you like through sixteen rows of pegs.', max: '1000×', model: 'plinko', accent: '#d4ff3a' },
  { id: 'limbo', name: 'Limbo', path: '/limbo', index: '06', tagline: 'Name a number. Pray it clears.', desc: 'Set your target, launch, and see if the curve climbs past it.', max: '1,000,000×', model: 'limbo', accent: '#ff4d2d' },
  { id: 'dice', name: 'Dice', path: '/dice', index: '07', tagline: 'Slide the odds. Roll the board.', desc: 'Pick a line between 0 and 100 — over or under. You set the risk.', max: '49.5×', model: 'dice', accent: '#ece8df' },
  { id: 'wheel', name: 'Wheel', path: '/wheel', index: '08', tagline: 'Fifty slices. One pointer.', desc: 'Low, medium or high risk segments on a wheel that never sleeps.', max: '49.5×', model: 'wheel', accent: '#e6c27a' },
];

export const gameLabel = (id: string) => {
  if (id.startsWith('slot:')) return id.slice(5).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return ORIGINALS.find((g) => g.id === id)?.name ?? id;
};
