// Craps — one call settles every bet: the shooter rolls until all placed bets are decided.
//   pass       come-out 7/11 win, 2/3/12 lose, otherwise the point must repeat before a 7            1:1   (98.59%)
//   dontpass   the mirror image, 12 on the come-out is a push (bar 12)                                1:1   (98.64%)
//   field      one roll: 3 4 9 10 11 pay 1:1, 2 pays 2:1, 12 pays 3:1                                         (97.22%)
//   any7 / anycraps / yo11 / aces2 / boxcars12   one-roll props priced at 99%
//   hard4 / hard6 / hard8 / hard10                the double before a 7 or the easy way, priced at 99%
import { multiBet, registerLabel, registerEdge } from '../../bank.js';

const r2 = (x) => Math.round(x * 100) / 100;
export const CRAPS_PAYS = {
  pass: 2, dontpass: 2, field: 2, field2: 3, field12: 4,
  any7: r2(0.99 * 6), anycraps: r2(0.99 * 9), yo11: r2(0.99 * 18), aces2: r2(0.99 * 36), boxcars12: r2(0.99 * 36),
  hard4: r2(0.99 * 9), hard10: r2(0.99 * 9), hard6: r2(0.99 * 11), hard8: r2(0.99 * 11),
};
export const CRAPS_AREAS = ['pass', 'dontpass', 'field', 'any7', 'anycraps', 'yo11', 'aces2', 'boxcars12', 'hard4', 'hard6', 'hard8', 'hard10'];

/** Rolls until every bet in `areas` is settled. Returns the roll list, the point and a result per area. */
export function playCraps(rng, areas) {
  const rolls = [];
  const result = {};
  const open = new Set(areas);
  let point = null;
  const roll = () => {
    const d = [rng.int(6) + 1, rng.int(6) + 1];
    rolls.push(d);
    return d;
  };
  for (let n = 0; n < 400 && (n === 0 || open.size); n++) {
    const [a, b] = roll();
    const t = a + b;
    const first = n === 0;
    if (first) {
      for (const k of ['field', 'any7', 'anycraps', 'yo11', 'aces2', 'boxcars12']) {
        if (!open.has(k)) continue;
        const win = { field: [2, 3, 4, 9, 10, 11, 12].includes(t), any7: t === 7, anycraps: [2, 3, 12].includes(t), yo11: t === 11, aces2: t === 2, boxcars12: t === 12 }[k];
        result[k] = win ? (k === 'field' && t === 2 ? 'win2' : k === 'field' && t === 12 ? 'win12' : 'win') : 'lose';
        open.delete(k);
      }
    }
    for (const hv of [4, 6, 8, 10]) {
      const k = `hard${hv}`;
      if (!open.has(k)) continue;
      if (t === 7) (result[k] = 'lose'), open.delete(k);
      else if (t === hv) (result[k] = a === b ? 'win' : 'lose'), open.delete(k);
    }
    if (open.has('pass') || open.has('dontpass')) {
      let pass = null;
      if (point === null) {
        if (t === 7 || t === 11) pass = 'win';
        else if (t === 2 || t === 3 || t === 12) pass = 'lose';
        else point = t;
        if (pass) {
          if (open.has('pass')) (result.pass = pass), open.delete('pass');
          if (open.has('dontpass')) (result.dontpass = t === 12 ? 'push' : pass === 'win' ? 'lose' : 'win'), open.delete('dontpass');
        }
      } else if (t === point || t === 7) {
        const won = t === point;
        if (open.has('pass')) (result.pass = won ? 'win' : 'lose'), open.delete('pass');
        if (open.has('dontpass')) (result.dontpass = won ? 'lose' : 'win'), open.delete('dontpass');
      }
    }
  }
  return { rolls, point, result };
}

export function crapsPays(result) {
  const pays = {};
  for (const [k, r] of Object.entries(result)) {
    if (r === 'push') pays[k] = 1;
    else if (r === 'win2') pays[k] = CRAPS_PAYS.field2;
    else if (r === 'win12') pays[k] = CRAPS_PAYS.field12;
    else if (r === 'win') pays[k] = CRAPS_PAYS[k];
    else pays[k] = 0;
  }
  return pays;
}

export default function register(router) {
  registerLabel('craps', 'Craps');
  registerEdge('craps', 0.0141);
  router.get('/craps/table', (_req, res) => res.json({ pays: CRAPS_PAYS, areas: CRAPS_AREAS }));
  router.post('/craps', (req, res) => {
    const placed = Object.keys(req.body?.bets ?? {}).filter((k) => CRAPS_AREAS.includes(k) && Number(req.body.bets[k]) > 0);
    res.json(
      multiBet(req.user, 'craps', req.body?.bets, (k) => CRAPS_AREAS.includes(k), (rng) => {
        const r = playCraps(rng, placed);
        return { rolls: r.rolls, point: r.point, results: r.result, pays: crapsPays(r.result) };
      }),
    );
  });
}
