import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, publicUser, HttpError, userIdFromToken } from '../auth.js';
import { publicRanks } from '../vip.js';
import {
  rewardsSummary, claimRakeback, claimRankRewards, claimReload, spinWheel, claimMission, claimReferral, redeemPromo,
  achievementsFor, raceSummary, jackpotSummary, listNotifications, markNotificationsRead, tip, startRain, joinRain,
  publicRain, publicProfile, limitsFor, setLimits, WHEEL,
} from '../rewards.js';

export const rewardRoutes = Router();
const me = (id) => publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
const optionalUser = (req) => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? userIdFromToken(h.slice(7)) : null;
};

// ---------- VIP & rewards hub
rewardRoutes.get('/vip', (_req, res) => res.json({ ranks: publicRanks(), wheel: WHEEL }));
rewardRoutes.get('/rewards', requireAuth, (req, res) => res.json(rewardsSummary(req.user.id)));
rewardRoutes.post('/rewards/rakeback', requireAuth, (req, res) => {
  const r = claimRakeback(req.user.id);
  res.json({ ...r, user: me(req.user.id) });
});
rewardRoutes.post('/rewards/rank', requireAuth, (req, res) => res.json({ amount: claimRankRewards(req.user.id), user: me(req.user.id) }));
rewardRoutes.post('/rewards/reload/:kind', requireAuth, (req, res) => res.json({ amount: claimReload(req.user.id, req.params.kind), user: me(req.user.id) }));
rewardRoutes.post('/rewards/wheel', requireAuth, (req, res) => {
  const r = spinWheel(req.user.id);
  res.json({ ...r, user: me(req.user.id) });
});
rewardRoutes.post('/rewards/missions/:slot/claim', requireAuth, (req, res) => {
  const r = claimMission(req.user.id, req.params.slot);
  res.json({ ...r, user: me(req.user.id) });
});
rewardRoutes.post('/rewards/referral/claim', requireAuth, (req, res) => res.json({ amount: claimReferral(req.user.id), user: me(req.user.id) }));
rewardRoutes.post('/promo/redeem', requireAuth, (req, res) => {
  const r = redeemPromo(req.user.id, req.body.code);
  res.json({ ...r, user: me(req.user.id) });
});
rewardRoutes.get('/achievements', requireAuth, (req, res) => res.json(achievementsFor(req.user.id)));

// ---------- race & jackpot (public)
rewardRoutes.get('/race', (req, res) => res.json(raceSummary(optionalUser(req))));
rewardRoutes.get('/jackpot', (_req, res) => res.json(jackpotSummary()));

// ---------- notifications
rewardRoutes.get('/notifications', requireAuth, (req, res) => res.json(listNotifications(req.user.id)));
rewardRoutes.post('/notifications/read', requireAuth, (req, res) => {
  markNotificationsRead(req.user.id);
  res.json({ ok: true });
});

// ---------- social: tips & rain
rewardRoutes.post('/tips', requireAuth, (req, res) => res.json({ ...tip(req.user, req.body.to, req.body.amount), user: me(req.user.id) }));
rewardRoutes.get('/rain', (_req, res) => res.json(publicRain()));
rewardRoutes.post('/rain', requireAuth, (req, res) => {
  const r = startRain({ amountCoins: req.body.amount, by: req.user.username, byUserId: req.user.id, seconds: Number(req.body.seconds) || 60 });
  res.json({ rain: r, user: me(req.user.id) });
});
rewardRoutes.post('/rain/join', requireAuth, (req, res) => res.json(joinRain(req.user)));

// ---------- profiles
rewardRoutes.get('/users/:name', (req, res) => res.json(publicProfile(req.params.name)));
rewardRoutes.put('/me/bio', requireAuth, (req, res) => {
  const bio = String(req.body.bio ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(bio, req.user.id);
  res.json({ user: me(req.user.id) });
});

// ---------- responsible play
rewardRoutes.get('/me/limits', requireAuth, (req, res) => res.json(limitsFor(req.user.id)));
rewardRoutes.put('/me/limits', requireAuth, (req, res) => {
  const b = req.body ?? {};
  for (const k of ['dailyWager', 'dailyLoss', 'excludeDays']) {
    if (b[k] !== undefined && !(Number(b[k]) >= 0)) throw new HttpError(400, `Invalid ${k}`);
  }
  res.json(setLimits(req.user.id, b));
});
