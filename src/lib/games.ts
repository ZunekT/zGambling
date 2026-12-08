export type GameMeta = {
  id: string;
  name: string;
  path: string;
  emoji: string;
  desc: string;
  from: string;
  to: string;
  tag?: string;
};

export const ORIGINALS: GameMeta[] = [
  { id: 'coinflip', name: 'Coinflip', path: '/coinflip', emoji: '🪙', desc: 'Heads or tails. 1.98× in a heartbeat.', from: '#ffd34d', to: '#f97316', tag: 'Classic' },
  { id: 'mines', name: 'Mines', path: '/mines', emoji: '💣', desc: 'Dodge the bombs, stack the multiplier.', from: '#3dffa2', to: '#0ea5e9', tag: 'Hot' },
  { id: 'crossing', name: 'Neon Crossing', path: '/crossing', emoji: '🐥', desc: 'Hop across traffic lanes. Cash out alive.', from: '#fde047', to: '#ef4444', tag: 'New' },
  { id: 'diamonds', name: 'Diamonds', path: '/diamonds', emoji: '💎', desc: 'Five gems. Match colours, win big.', from: '#22d3ee', to: '#8b5cf6' },
  { id: 'dice', name: 'Dice', path: '/dice', emoji: '🎲', desc: 'Slide your odds. Roll over or under.', from: '#8b5cf6', to: '#ff2bd6' },
  { id: 'limbo', name: 'Limbo', path: '/limbo', emoji: '🚀', desc: 'Pick a target. Pray it launches.', from: '#ff2bd6', to: '#7c3aed' },
  { id: 'plinko', name: 'Plinko', path: '/plinko', emoji: '🔻', desc: 'Drop the ball, chase 1000×.', from: '#f472b6', to: '#22d3ee' },
  { id: 'wheel', name: 'Wheel', path: '/wheel', emoji: '🎡', desc: 'Spin the neon wheel of fortune.', from: '#a3ff12', to: '#8b5cf6' },
];

export const gameLabel = (id: string) => {
  if (id.startsWith('slot:')) return id.slice(5).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return ORIGINALS.find((g) => g.id === id)?.name ?? id;
};
export const gameEmoji = (id: string) => (id.startsWith('slot:') ? '🎰' : ORIGINALS.find((g) => g.id === id)?.emoji ?? '🎮');
