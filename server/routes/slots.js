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
  res.json(
    instantBet(req.user, `slot:${cfg.id}`, req.body.amount, (rng) => {
      const r = spinSlot(cfg, rng);
      return { ...r, log: { fs: r.freeSpinsAwarded } };
    })
  );
});
