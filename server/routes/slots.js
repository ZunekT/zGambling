import { Router } from 'express';
import { requireAuth, HttpError } from '../auth.js';
import { instantBet } from '../bank.js';
import { SLOTS, SLOT_CONFIGS } from '../slots/configs.js';
import { spinSlot, publicConfig } from '../slots/engine.js';

export const slotRoutes = Router();

const list = SLOT_CONFIGS.map(publicConfig);
slotRoutes.get('/', (_req, res) => res.json(list));
slotRoutes.get('/:id', (req, res) => {
  const cfg = SLOTS[req.params.id];
  if (!cfg) throw new HttpError(404, 'Unknown slot');
  res.json(publicConfig(cfg));
});

slotRoutes.post('/:id/spin', requireAuth, (req, res) => {
  const cfg = SLOTS[req.params.id];
  if (!cfg) throw new HttpError(404, 'Unknown slot');
  const bet = Number(req.body.amount);
  res.json(
    instantBet(req.user, `slot:${cfg.id}`, req.body.amount, (rng) => {
      const r = spinSlot(cfg, rng);
      return { ...r, bet, log: { fs: r.freeSpinsAwarded } };
    })
  );
});

/**
 * Bonus buy: pay buyCost × bet up front for a round that is guaranteed to trigger the free spins.
 * The whole purchase is the stake; the round's multiplier (in bets) is divided by the cost so the
 * ledger records the return on what was actually paid.
 */
slotRoutes.post('/:id/buy', requireAuth, (req, res) => {
  const cfg = SLOTS[req.params.id];
  if (!cfg) throw new HttpError(404, 'Unknown slot');
  if (!cfg.buyCost) throw new HttpError(400, 'This machine has no bonus buy');
  const bet = Math.round(Number(req.body.amount) * 100) / 100;
  if (!(bet > 0)) throw new HttpError(400, 'Invalid bet amount');
  const stake = Math.round(bet * cfg.buyCost * 100) / 100;
  res.json(
    instantBet(req.user, `slot:${cfg.id}`, stake, (rng) => {
      const r = spinSlot(cfg, rng, { buy: true });
      return { ...r, multiplier: r.multiplier / cfg.buyCost, roundMultiplier: r.multiplier, bet, buyCost: cfg.buyCost, log: { fs: r.freeSpinsAwarded, buy: cfg.buyCost } };
    })
  );
});
