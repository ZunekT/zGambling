// Bingo — 75-ball card (B 1-15, I 16-30, N 31-45 with a free centre, G 46-60, O 61-75), drawn by the round's rng.
// The draw count sets the mode; the result pays by completed lines (5 rows, 5 columns, 2 diagonals).
// Paytables were solved against the exact line distribution (all 2^24 marking patterns enumerated):
//   quick (50 balls) 98.98%   classic (40 balls) 98.80%   hard (30 balls) 98.97%
import { HttpError } from '../../auth.js';
import { instantBet, registerLabel, registerEdge } from '../../bank.js';

// pays[k] = multiplier for k completed lines; the last entry also covers "k or more"
export const BINGO_MODES = {
  quick: { balls: 50, pays: [0, 0.3, 1, 1.5, 2.4, 4, 8, 15, 30, 60, 120, 120, 500], rtp: 0.9898 },
  classic: { balls: 40, pays: [0, 0.9, 3, 10, 25, 60, 150, 400, 1000], rtp: 0.988 },
  hard: { balls: 30, pays: [0, 4.2, 25, 150, 1000, 2500], rtp: 0.9897 },
};

export const BINGO_LINES = (() => {
  const L = [];
  for (let r = 0; r < 5; r++) L.push([0, 1, 2, 3, 4].map((c) => [c, r]));
  for (let c = 0; c < 5; c++) L.push([0, 1, 2, 3, 4].map((r) => [c, r]));
  L.push([0, 1, 2, 3, 4].map((i) => [i, i]));
  L.push([0, 1, 2, 3, 4].map((i) => [i, 4 - i]));
  return L;
})();

export function playBingo(rng, mode) {
  const m = BINGO_MODES[mode];
  // card[c][r]; 0 = free centre
  const card = [0, 1, 2, 3, 4].map((c) => rng.shuffle(15).slice(0, 5).map((x) => x + 1 + c * 15));
  card[2][2] = 0;
  const drawn = rng.shuffle(75).slice(0, m.balls).map((x) => x + 1);
  const set = new Set(drawn);
  const marked = (c, r) => card[c][r] === 0 || set.has(card[c][r]);
  const lines = BINGO_LINES.map((l, i) => (l.every(([c, r]) => marked(c, r)) ? i : -1)).filter((i) => i >= 0);
  const k = Math.min(lines.length, m.pays.length - 1);
  // order in which the card's numbers were hit (to animate daubs in draw order)
  return { card, drawn, lines, multiplier: m.pays[k] };
}

export default function register(router) {
  registerLabel('bingo', 'Bingo');
  registerEdge('bingo', 0.011);
  router.get('/bingo/table', (_req, res) => res.json({ modes: BINGO_MODES, lines: BINGO_LINES }));
  router.post('/bingo', (req, res) => {
    const mode = req.body?.mode ?? 'classic';
    if (!Object.hasOwn(BINGO_MODES, mode)) throw new HttpError(400, 'Mode: quick, classic or hard');
    res.json(
      instantBet(req.user, 'bingo', req.body?.amount, (rng) => {
        const r = playBingo(rng, mode);
        return { mode, ...r, log: { mode, lines: r.lines.length } };
      }),
    );
  });
}
