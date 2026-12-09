import { HttpError } from '../../auth.js';
import { instantBet, registerEdge, registerLabel } from '../../bank.js';
import { GLIDE, RTP, glideResult, round2 } from './_inst2.js';

/** Glide — pick a target; the strip stops on a result with P(result ≥ x) = 0.99 / x. */
export default function register(router) {
  registerLabel('glide', 'Glide');
  registerEdge('glide', 1 - RTP);

  router.get('/glide/table', (_req, res) => res.json({ ...GLIDE, rtp: RTP }));

  router.post('/glide', (req, res) => {
    const raw = req.body?.target;
    const n = typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : NaN;
    const target = round2(n);
    if (!Number.isFinite(n) || !(target >= GLIDE.min && target <= GLIDE.max)) throw new HttpError(400, `Target must be between ${GLIDE.min} and ${GLIDE.max}`);
    res.json(
      instantBet(req.user, 'glide', req.body?.amount, (rng) => {
        const result = glideResult(rng);
        const win = result >= target;
        return { result, target, win, chance: RTP / target, multiplier: win ? target : 0, log: { result, target } };
      })
    );
  });
}
