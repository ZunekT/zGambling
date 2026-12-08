import { prepare } from './engine.js';

// helpers ------------------------------------------------------------
const E = (id, e, w, pays, extra = {}) => ({ id, e, w, pays, ...extra });
const T = (id, t, color, w, pays) => ({ id, t, color, w, pays });
const p = (a, b, c) => ({ 3: a, 4: b, 5: c });
const royals = (w = [16, 15, 14, 13], colors = ['#f472b6', '#60a5fa', '#34d399', '#fbbf24']) => [
  T('A', 'A', colors[0], w[0], p(5, 20, 60)),
  T('K', 'K', colors[1], w[1], p(5, 15, 50)),
  T('Q', 'Q', colors[2], w[2], p(4, 12, 40)),
  T('J', 'J', colors[3], w[3], p(3, 10, 30)),
];
const classic = (pay) => ({ 3: pay });
const tiers = (a, b, c) => ({ 8: a, 10: b, 12: c });

// The `scale` values were tuned with `node server/tools/rtp.js` so every slot lands near 96% RTP.
export const SLOT_CONFIGS = [
  {
    id: 'neon-fruits', name: 'Neon Fruits', tagline: 'Classic 3-reeler drenched in neon',
    mode: 'lines', reels: 3, rows: 3, volatility: 'low', maxWin: 1000, scale: 1.55,
    theme: { from: '#ff2bd6', to: '#7c3aed', accent: '#ffe14d', glow: '#ff2bd6', pattern: 'grid' },
    symbols: [
      E('cherry', '🍒', 22, classic(5)), E('lemon', '🍋', 20, classic(8)), E('orange', '🍊', 18, classic(10)),
      E('grape', '🍇', 14, classic(15)), E('melon', '🍉', 10, classic(25)), E('bell', '🔔', 7, classic(50)),
      E('seven', '7️⃣', 4, classic(150)), E('star', '⭐', 4, classic(250), { wild: true }),
    ],
  },
  {
    id: 'inferno-sevens', name: 'Inferno Sevens', tagline: 'Three reels. Pure fire. Zero mercy.',
    mode: 'lines', reels: 3, rows: 3, volatility: 'high', maxWin: 2500, scale: 1.21,
    theme: { from: '#ff4d00', to: '#7f1d1d', accent: '#ffd000', glow: '#ff6a00', pattern: 'flames' },
    symbols: [
      E('dice', '🎲', 26, classic(4)), E('bolt', '⚡', 24, classic(6)), E('money', '💰', 16, classic(12)),
      E('crown', '👑', 9, classic(40)), E('seven', '7️⃣', 4, classic(200)), E('fire', '🔥', 3, classic(500), { wild: true }),
    ],
  },
  {
    id: 'sands-of-anubis', name: 'Sands of Anubis', tagline: 'Unseal the tomb — 10 free spins at x2',
    mode: 'lines', reels: 5, rows: 3, volatility: 'medium', scale: 2.73,
    theme: { from: '#f59e0b', to: '#78350f', accent: '#fde68a', glow: '#fbbf24', pattern: 'sand' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 10, mult: 2, retrigger: 5 },
    symbols: [
      ...royals(),
      E('scarab', '🪲', 9, p(10, 40, 150)), E('snake', '🐍', 8, p(15, 50, 200)), E('eagle', '🦅', 6, p(20, 80, 300)),
      E('amphora', '🏺', 5, p(25, 100, 500)), E('eye', '👁️', 4, p(40, 200, 1000), { wild: true }),
      E('pyramid', '🔺', 2.6, { 3: 2, 4: 10, 5: 50 }, { scatter: true }),
    ],
  },
  {
    id: 'dragons-hoard', name: "Dragon's Hoard", tagline: '243 ways to wake the beast',
    mode: 'ways', reels: 5, rows: 3, waysDivisor: 25, volatility: 'high', scale: 1.2,
    theme: { from: '#ef4444', to: '#14532d', accent: '#facc15', glow: '#ef4444', pattern: 'scales' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 8, mult: 3, retrigger: 4 },
    symbols: [
      ...royals([17, 16, 15, 14], ['#facc15', '#ef4444', '#22c55e', '#38bdf8']),
      E('coin', '🪙', 9, p(8, 25, 80)), E('envelope', '🧧', 8, p(10, 30, 100)), E('pagoda', '🏯', 6, p(15, 50, 150)),
      E('gold', '💰', 4.5, p(25, 80, 300)), E('dragon', '🐉', 3, p(50, 150, 600), { wild: true }),
      E('lantern', '🏮', 2.4, { 3: 2, 4: 8, 5: 40 }, { scatter: true }),
    ],
  },
  {
    id: 'cosmic-crystals', name: 'Cosmic Crystals', tagline: 'Drift through a nebula of gems',
    mode: 'lines', reels: 5, rows: 3, volatility: 'medium', scale: 2.72,
    theme: { from: '#22d3ee', to: '#4c1d95', accent: '#a5f3fc', glow: '#22d3ee', pattern: 'stars' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 12, mult: 2, retrigger: 6 },
    symbols: [
      ...royals([16, 15, 14, 13], ['#22d3ee', '#a78bfa', '#f472b6', '#34d399']),
      E('moon', '🌙', 9, p(10, 35, 120)), E('comet', '☄️', 8, p(12, 45, 160)), E('ufo', '🛸', 6, p(20, 70, 250)),
      E('planet', '🪐', 4.5, p(30, 120, 600)), E('crystal', '💎', 4, p(40, 200, 1000), { wild: true }),
      E('sparkle', '✨', 2.6, { 3: 2, 4: 10, 5: 50 }, { scatter: true }),
    ],
  },
  {
    id: 'pirates-plunder', name: "Pirate's Plunder", tagline: '1024 ways across the seven seas',
    mode: 'ways', reels: 5, rows: 4, waysDivisor: 50, volatility: 'high', scale: 0.78,
    theme: { from: '#0ea5e9', to: '#1e1b4b', accent: '#fbbf24', glow: '#38bdf8', pattern: 'waves' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 10, mult: 2, retrigger: 5 },
    symbols: [
      ...royals([17, 16, 15, 14], ['#fbbf24', '#38bdf8', '#f87171', '#a3e635']),
      E('compass', '🧭', 9, p(8, 25, 80)), E('anchor', '⚓', 8, p(10, 30, 100)), E('parrot', '🦜', 6, p(15, 50, 150)),
      E('map', '🗺️', 5, p(20, 60, 250)), E('chest', '💰', 4, p(30, 100, 400)),
      E('flag', '🏴‍☠️', 3, p(50, 150, 600), { wild: true }), E('skull', '💀', 2.3, { 3: 2, 4: 10, 5: 50 }, { scatter: true }),
    ],
  },
  {
    id: 'sakura-spirits', name: 'Sakura Spirits', tagline: 'Petals fall, multipliers rise',
    mode: 'ways', reels: 5, rows: 3, waysDivisor: 25, volatility: 'medium', scale: 1.22,
    theme: { from: '#f9a8d4', to: '#831843', accent: '#fff1f2', glow: '#f472b6', pattern: 'petals' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 10, mult: 2, retrigger: 5 },
    symbols: [
      ...royals([17, 16, 15, 14], ['#f9a8d4', '#fda4af', '#c4b5fd', '#fcd34d']),
      E('tea', '🍵', 9, p(8, 25, 80)), E('chime', '🎐', 8, p(10, 30, 100)), E('lantern', '🏮', 6, p(15, 50, 150)),
      E('fox', '🦊', 4.5, p(25, 80, 300)), E('blossom', '🌸', 3, p(50, 150, 600), { wild: true }),
      E('gate', '⛩️', 2.4, { 3: 2, 4: 8, 5: 40 }, { scatter: true }),
    ],
  },
  {
    id: 'frost-realm', name: 'Frost Realm', tagline: 'Shatter the ice, claim the throne',
    mode: 'lines', reels: 5, rows: 3, volatility: 'medium', scale: 2.68,
    theme: { from: '#93c5fd', to: '#0c4a6e', accent: '#e0f2fe', glow: '#7dd3fc', pattern: 'snow' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 10, mult: 3, retrigger: 5 },
    symbols: [
      ...royals([16, 15, 14, 13], ['#e0f2fe', '#93c5fd', '#a5b4fc', '#67e8f9']),
      E('ice', '🧊', 9, p(10, 35, 120)), E('shield', '🛡️', 8, p(12, 45, 160)), E('sword', '⚔️', 6, p(20, 70, 250)),
      E('wolf', '🐺', 4.5, p(30, 120, 600)), E('snowflake', '❄️', 4, p(40, 200, 1000), { wild: true }),
      E('orb', '🔮', 2.5, { 3: 2, 4: 10, 5: 50 }, { scatter: true }),
    ],
  },
  {
    id: 'candy-storm', name: 'Candy Storm', tagline: 'Pay-anywhere tumbles & bomb multipliers',
    mode: 'cluster', reels: 6, rows: 5, volatility: 'high', scale: 1.1,
    theme: { from: '#fb7185', to: '#a21caf', accent: '#fef08a', glow: '#f472b6', pattern: 'candy' },
    fs: { trigger: 4, spins: 10, retrigger: 5, retriggerOn: 3 },
    symbols: [
      E('candy', '🍬', 20, tiers(0.25, 0.75, 2)), E('lolli', '🍭', 18, tiers(0.4, 0.9, 4)),
      E('donut', '🍩', 15, tiers(0.5, 1, 5)), E('cookie', '🍪', 13, tiers(0.8, 1.2, 8)),
      E('cupcake', '🧁', 11, tiers(1, 1.5, 10)), E('choco', '🍫', 9, tiers(1.5, 2, 12)),
      E('berry', '🍓', 7, tiers(2, 5, 15)), E('heart', '💖', 5, tiers(10, 25, 50)),
      E('rainbow', '🌈', 1.7, { 4: 3, 5: 5, 6: 100 }, { scatter: true }),
      E('bomb', '💣', 1.4, null, { mult: [2, 2, 3, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 50, 100] }),
    ],
  },
  {
    id: 'gem-avalanche', name: 'Gem Avalanche', tagline: 'Cascading gems with lightning multipliers',
    mode: 'cluster', reels: 6, rows: 5, volatility: 'very high', scale: 0.59, multInBase: true,
    theme: { from: '#a78bfa', to: '#0f766e', accent: '#fde047', glow: '#a78bfa', pattern: 'facets' },
    fs: { trigger: 4, spins: 12, retrigger: 5, retriggerOn: 3 },
    symbols: [
      E('green', '🟢', 20, tiers(0.25, 0.75, 2)), E('blue', '🔷', 18, tiers(0.4, 0.9, 4)),
      E('orange', '🔶', 15, tiers(0.5, 1, 5)), E('purple', '🟣', 13, tiers(0.8, 1.2, 8)),
      E('ring', '💍', 10, tiers(1, 1.5, 10)), E('gem', '💎', 8, tiers(1.5, 2, 12)),
      E('crown', '👑', 6, tiers(2.5, 6, 20)), E('trophy', '🏆', 4, tiers(10, 25, 50)),
      E('star', '🌟', 1.6, { 4: 3, 5: 5, 6: 100 }, { scatter: true }),
      E('bolt', '⚡', 0.22, null, { mult: [2, 2, 2, 3, 3, 4, 5, 5, 8, 10, 15, 25, 50] }),
    ],
  },
  {
    id: 'jungle-jackpot', name: 'Jungle Jackpot', tagline: 'The volcano rumbles with free spins',
    mode: 'lines', reels: 5, rows: 3, volatility: 'medium', scale: 2.77,
    theme: { from: '#4ade80', to: '#14532d', accent: '#fde047', glow: '#22c55e', pattern: 'leaves' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 10, mult: 2, retrigger: 5 },
    symbols: [
      ...royals([16, 15, 14, 13], ['#fde047', '#4ade80', '#fb923c', '#f472b6']),
      E('banana', '🍌', 9, p(10, 35, 120)), E('parrot', '🦜', 8, p(12, 45, 160)), E('snake', '🐍', 6, p(20, 70, 250)),
      E('tiger', '🐯', 4.5, p(30, 120, 600)), E('idol', '🗿', 4, p(40, 200, 1000), { wild: true }),
      E('volcano', '🌋', 2.6, { 3: 2, 4: 10, 5: 50 }, { scatter: true }),
    ],
  },
  {
    id: 'deep-sea', name: 'Deep Sea Treasures', tagline: '1024 ways in the abyss',
    mode: 'ways', reels: 5, rows: 4, waysDivisor: 50, volatility: 'medium', scale: 0.76,
    theme: { from: '#06b6d4', to: '#082f49', accent: '#67e8f9', glow: '#06b6d4', pattern: 'bubbles' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 12, mult: 2, retrigger: 6 },
    symbols: [
      ...royals([17, 16, 15, 14], ['#67e8f9', '#5eead4', '#93c5fd', '#fda4af']),
      E('shell', '🐚', 9, p(8, 25, 80)), E('crab', '🦀', 8, p(10, 30, 100)), E('fish', '🐠', 6, p(15, 50, 150)),
      E('octopus', '🐙', 5, p(20, 60, 250)), E('shark', '🦈', 4, p(30, 100, 400)),
      E('trident', '🔱', 3, p(50, 150, 600), { wild: true }), E('mermaid', '🧜', 2.3, { 3: 2, 4: 10, 5: 50 }, { scatter: true }),
    ],
  },
  {
    id: 'midnight-manor', name: 'Midnight Manor', tagline: 'When the full moon rises, wins bite',
    mode: 'ways', reels: 5, rows: 3, waysDivisor: 25, volatility: 'high', scale: 1.2,
    theme: { from: '#dc2626', to: '#1e1b4b', accent: '#fecaca', glow: '#dc2626', pattern: 'fog' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 8, mult: 3, retrigger: 4 },
    symbols: [
      ...royals([17, 16, 15, 14], ['#fecaca', '#c4b5fd', '#fca5a5', '#e9d5ff']),
      E('candle', '🕯️', 9, p(8, 25, 80)), E('rose', '🥀', 8, p(10, 30, 100)), E('bat', '🦇', 6, p(15, 50, 150)),
      E('vampire', '🧛', 4.5, p(25, 80, 300)), E('moon', '🌕', 3, p(50, 150, 600), { wild: true }),
      E('castle', '🏰', 2.4, { 3: 2, 4: 8, 5: 40 }, { scatter: true }),
    ],
  },
  {
    id: 'cyber-heist', name: 'Cyber Heist', tagline: 'Hack the vault. Jack the jackpot.',
    mode: 'lines', reels: 5, rows: 3, volatility: 'high', scale: 2.78,
    theme: { from: '#00ffa3', to: '#0f172a', accent: '#00e5ff', glow: '#00ffa3', pattern: 'circuit' },
    wildReels: [1, 2, 3],
    fs: { trigger: 3, spins: 10, mult: 3, retrigger: 5 },
    symbols: [
      ...royals([16, 15, 14, 13], ['#00ffa3', '#00e5ff', '#f0abfc', '#fde047']),
      E('disk', '💾', 9, p(10, 35, 120)), E('card', '💳', 8, p(12, 45, 160)), E('lock', '🔐', 6, p(20, 70, 250)),
      E('robot', '🤖', 4, p(30, 150, 750)), E('brain', '🧠', 3.6, p(50, 250, 1500), { wild: true }),
      E('satellite', '🛰️', 2.5, { 3: 2, 4: 10, 5: 50 }, { scatter: true }),
    ],
  },
].map(prepare);

export const SLOTS = Object.fromEntries(SLOT_CONFIGS.map((c) => [c.id, c]));
