import { HttpError } from '../../auth.js';
import { registerEdge, registerLabel } from '../../bank.js';
import { stateful } from '../framework.js';
import { RTP, VAULT, VAULT_DIALS, own, vaultMult, vaultPick, vaultStart, vaultTable } from './_inst2.js';

/** Vault — crack six dials one digit at a time; every dial hides alarms. */
export default function register(router) {
  registerLabel('vault', 'Vault');
  registerEdge('vault', 1 - RTP);

  const table = vaultTable();
  router.get('/vault/table', (_req, res) => res.json(table));

  // the shared /start handler reads req.body.amount directly: make a body-less request a clean 400, not a 500
  router.post('/vault/start', (req, _res, next) => {
    if (!req.body || typeof req.body !== 'object') req.body = {};
    next();
  });

  stateful(router, 'vault', {
    validate: (b) => {
      if (b.difficulty !== undefined && b.difficulty !== null && !own(VAULT, b.difficulty)) throw new HttpError(400, 'Unknown difficulty');
    },
    start: (b, rng) => vaultStart(rng, b.difficulty ?? 'medium'),
    view: (s, reveal) => ({
      difficulty: s.difficulty,
      dials: VAULT_DIALS,
      alarmsPerDial: VAULT[s.difficulty].alarms,
      level: s.level,
      picks: s.picks,
      multiplier: vaultMult(s.difficulty, s.level),
      next: s.level < VAULT_DIALS ? vaultMult(s.difficulty, s.level + 1) : null,
      // alarms of dials already passed are harmless to show; the rest only once the round is over
      alarms: reveal ? s.alarms : s.alarms.slice(0, s.level),
      sealed: reveal ? !!s.sealed : false,
      cracked: reveal ? s.level >= VAULT_DIALS : false,
    }),
    log: (s) => ({ difficulty: s.difficulty, level: s.level, sealed: !!s.sealed }),
    actions: {
      pick: (s, b) => {
        const raw = b.digit;
        const ok = (typeof raw === 'number' && Number.isInteger(raw)) || (typeof raw === 'string' && /^\d$/.test(raw.trim()));
        const digit = ok ? Number(raw) : NaN;
        if (!(digit >= 0 && digit <= 9)) throw new HttpError(400, 'Pick a digit from 0 to 9');
        return vaultPick(s, digit);
      },
      cashout: (s) => {
        if (!s.level) throw new HttpError(400, 'Crack at least one dial first');
        return { done: true, multiplier: vaultMult(s.difficulty, s.level) };
      },
    },
  });
}
