// Hoops: pick a shot range, one shot, instant result. Each shot hits with p = RTP / m, so every range returns exactly 99%.
import { instantBet, registerLabel, registerEdge } from '../../bank.js';
import { RTP, choice, pickPair, round } from './_sport.js';

export const SHOTS = [
  { id: 'layup', name: 'Layup', ft: 3, m: 1.3 },
  { id: 'mid', name: 'Mid-range', ft: 15, m: 1.98 },
  { id: 'three', name: 'Three', ft: 24, m: 3 },
  { id: 'logo', name: 'Logo', ft: 42, m: 10 },
  { id: 'blind', name: 'Blindfold', ft: 85, m: 100 },
].map((s) => ({ ...s, p: RTP / s.m }));
const IDS = SHOTS.map((s) => s.id);

/** How the ball goes in (or doesn't). Purely cosmetic, drawn after the outcome. */
const STYLES = {
  layup: { make: [['bank', 55], ['roll', 25], ['swish', 20]], miss: [['rimout', 55], ['board', 45]] },
  mid: { make: [['swish', 55], ['roll', 25], ['bank', 20]], miss: [['rimout', 50], ['brick', 35], ['airball', 15]] },
  three: { make: [['swish', 60], ['roll', 25], ['bank', 15]], miss: [['rimout', 45], ['brick', 35], ['airball', 20]] },
  logo: { make: [['swish', 45], ['bank', 35], ['roll', 20]], miss: [['airball', 45], ['brick', 30], ['rimout', 25]] },
  blind: { make: [['swish', 40], ['bank', 40], ['roll', 20]], miss: [['airball', 60], ['brick', 20], ['rimout', 20]] },
};

/** Resolves one shot. The first draw decides the outcome; later draws only shape the animation. */
export function resolveShot(rng, shot) {
  const made = rng.next() < shot.p;
  const style = pickPair(rng, STYLES[shot.id][made ? 'make' : 'miss']);
  const side = rng.next() < 0.5 ? -1 : 1;
  const seed = round(rng.next(), 4);
  return { shot: shot.id, made, style, side, seed, multiplier: made ? shot.m : 0 };
}

export default function register(router) {
  registerLabel('hoops', 'Hoops');
  registerEdge('hoops', 1 - RTP);

  router.get('/hoops/table', (_req, res) => res.json({ rtp: RTP, shots: SHOTS }));

  router.post('/hoops', (req, res) => {
    const id = choice(req.body?.shot, IDS, 'Pick a shot: layup, mid, three, logo or blind');
    const shot = SHOTS.find((s) => s.id === id);
    res.json(
      instantBet(req.user, 'hoops', req.body.amount, (rng) => {
        const r = resolveShot(rng, shot);
        return { ...r, chance: shot.p, log: { shot: shot.id, made: r.made, style: r.style } };
      })
    );
  });
}
