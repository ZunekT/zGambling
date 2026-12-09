import { tx } from '../db.js';
import { HttpError } from '../auth.js';
import { activeGame, assertGameEnabled, balanceOf, debitStake, finishBet, fromCents, parseAmount, takeRng } from '../bank.js';

export const floor2 = (x) => Math.floor(x * 100 + 1e-9) / 100;

/**
 * Registers a stateful (multi-request) game:
 *   GET  /:game/active, POST /:game/start, POST /:game/<action>
 * def.start(body, rng, ctx) -> state       (amount/nonce attached automatically; ctx.debit(cents) adds side stakes)
 * def.view(state, reveal) -> public fields  (reveal=true once the round is over)
 * def.afterStart?(state) -> {done, multiplier} | undefined
 * def.actions[name](state, body, ctx) -> {done, multiplier} | {extra} | undefined
 *   ctx.debit(cents) lets an action raise the stake (blackjack double).
 */
export function stateful(router, game, def) {
  const view = (s) => ({ active: true, amount: fromCents(s.amount), ...def.view(s, false) });
  const settle = (user, s, multiplier) => {
    const payout = Math.floor(s.amount * multiplier);
    activeGame.del(user.id, game);
    const fin = finishBet(user, game, s.amount, multiplier, payout, s.nonce, def.log ? def.log(s) : null);
    return { active: false, ...def.view(s, true), multiplier, payout: fromCents(payout), amount: fromCents(s.amount), ...fin };
  };

  router.get(`/${game}/active`, (req, res) => {
    res.json(
      tx(() => {
        const s = activeGame.get(req.user.id, game);
        if (!s) return { active: false };
        const r = def.onResume?.(s);
        if (r?.done) return settle(req.user, s, r.multiplier);
        return view(s);
      })
    );
  });

  router.post(`/${game}/start`, (req, res) => {
    assertGameEnabled(game);
    def.validate?.(req.body ?? {});
    const amount = parseAmount(req.body.amount);
    res.json(
      tx(() => {
        if (activeGame.get(req.user.id, game)) throw new HttpError(400, 'Finish your current round first');
        debitStake(req.user.id, amount);
        const { rng, fair } = takeRng(req.user.id);
        // start may place extra stakes up front (e.g. a side bet) through ctx.debit
        let extra = 0;
        const startCtx = {
          debit: (cents) => {
            debitStake(req.user.id, cents);
            extra += cents;
          },
        };
        const s = def.start(req.body ?? {}, rng, startCtx);
        s.amount = amount + extra;
        s.nonce = fair.nonce;
        const r = def.afterStart?.(s);
        if (r?.done) return { ...settle(req.user, s, r.multiplier), fair };
        activeGame.set(req.user.id, game, s);
        return { ...view(s), fair, balance: balanceOf(req.user.id) };
      })
    );
  });

  for (const [name, fn] of Object.entries(def.actions)) {
    router.post(`/${game}/${name}`, (req, res) => {
      res.json(
        tx(() => {
          const s = activeGame.get(req.user.id, game);
          if (!s) throw new HttpError(400, 'No active round');
          const ctx = {
            debit: (cents) => {
              debitStake(req.user.id, cents);
              s.amount += cents;
            },
          };
          const r = fn(s, req.body ?? {}, ctx);
          if (r?.done) return settle(req.user, s, r.multiplier);
          activeGame.set(req.user.id, game, s);
          return { ...view(s), ...(r?.extra ?? {}), balance: balanceOf(req.user.id) };
        })
      );
    });
  }
}
