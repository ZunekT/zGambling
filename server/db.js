import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'zgambling.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  balance INTEGER NOT NULL DEFAULT 0,
  banned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_bonus_at INTEGER NOT NULL DEFAULT 0,
  total_wagered INTEGER NOT NULL DEFAULT 0,
  total_won INTEGER NOT NULL DEFAULT 0,
  bets_count INTEGER NOT NULL DEFAULT 0,
  server_seed TEXT NOT NULL,
  client_seed TEXT NOT NULL,
  nonce INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game TEXT NOT NULL,
  amount INTEGER NOT NULL,
  multiplier REAL NOT NULL,
  payout INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  nonce INTEGER,
  details TEXT
);
CREATE INDEX IF NOT EXISTS idx_bets_user ON bets(user_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_bets_time ON bets(created_at);
CREATE TABLE IF NOT EXISTS active_games (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game TEXT NOT NULL,
  state TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, game)
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  admin_id INTEGER,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS chat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  username TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  level INTEGER NOT NULL DEFAULT 1,
  kind TEXT NOT NULL DEFAULT 'msg',
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_chat_time ON chat(id DESC);
CREATE INDEX IF NOT EXISTS idx_bets_user_time ON bets(user_id, created_at);
CREATE TABLE IF NOT EXISTS achievements (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);
CREATE TABLE IF NOT EXISTS missions (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  slot INTEGER NOT NULL,
  key TEXT NOT NULL,
  param TEXT,
  target INTEGER NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  reward INTEGER NOT NULL,
  claimed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, slot)
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  created_at INTEGER NOT NULL,
  read INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, id DESC);
CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY COLLATE NOCASE,
  amount INTEGER NOT NULL,
  max_uses INTEGER NOT NULL,
  uses INTEGER NOT NULL DEFAULT 0,
  min_rank INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS promo_redemptions (
  code TEXT NOT NULL COLLATE NOCASE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (code, user_id)
);
CREATE TABLE IF NOT EXISTS races (
  day TEXT PRIMARY KEY,
  prize INTEGER NOT NULL,
  paid_at INTEGER NOT NULL,
  results TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS jackpot_wins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  username TEXT NOT NULL,
  game TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
`);

// lightweight column migrations
function ensureColumn(table, column, ddl) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
}
ensureColumn('users', 'muted_until', 'muted_until INTEGER NOT NULL DEFAULT 0');
ensureColumn('chat', 'rank', 'rank TEXT'); // VIP rank key at the time of posting
// VIP / rewards
ensureColumn('users', 'rakeback', 'rakeback REAL NOT NULL DEFAULT 0'); // cents, fractional accrual
ensureColumn('users', 'rakeback_claimed', 'rakeback_claimed INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'vip_claimed', 'vip_claimed INTEGER NOT NULL DEFAULT 0'); // highest rank index whose reward was claimed
ensureColumn('users', 'last_weekly_at', 'last_weekly_at INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'last_monthly_at', 'last_monthly_at INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'last_cashback_at', 'last_cashback_at INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'last_wheel_at', 'last_wheel_at INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'win_streak', 'win_streak INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'loss_streak', 'loss_streak INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'best_streak', 'best_streak INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'best_multiplier', 'best_multiplier REAL NOT NULL DEFAULT 0');
ensureColumn('users', 'biggest_win', 'biggest_win INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'counters', "counters TEXT NOT NULL DEFAULT '{}'"); // JSON: slots, cards, missions, games[]
// referrals
ensureColumn('users', 'ref_code', 'ref_code TEXT');
ensureColumn('users', 'referred_by', 'referred_by INTEGER');
ensureColumn('users', 'ref_earned', 'ref_earned REAL NOT NULL DEFAULT 0');
ensureColumn('users', 'ref_total', 'ref_total INTEGER NOT NULL DEFAULT 0');
// responsible play
ensureColumn('users', 'limit_wager', 'limit_wager INTEGER NOT NULL DEFAULT 0'); // cents per day, 0 = none
ensureColumn('users', 'limit_loss', 'limit_loss INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'excluded_until', 'excluded_until INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'bio', "bio TEXT NOT NULL DEFAULT ''");
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_ref ON users(ref_code)');

const DEFAULT_SETTINGS = {
  startingBalance: 1000,
  dailyBonus: 250,
  minBet: 0.1,
  maxBet: 100000,
  announcement: '',
  disabledGames: [],
  chatEnabled: true,
  levelRewards: true,
  // VIP & rewards
  rakebackEnabled: true,
  reloadsEnabled: true, // weekly / monthly / cashback / wheel
  missionsEnabled: true,
  jackpotEnabled: true,
  jackpotSeed: 1000,
  jackpotRate: 0.005, // share of every stake that feeds the pool
  jackpotOdds: 2000000, // a bet of N coins hits with probability N / jackpotOdds
  raceEnabled: true,
  racePrize: 5000,
  tipsEnabled: true,
  rainEnabled: true,
  autoRain: true,
  rainAmount: 500,
  rainEveryMin: 60,
  referralsEnabled: true,
  referralBonus: 250,
};

export function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const s = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in DEFAULT_SETTINGS) s[r.key] = JSON.parse(r.value);
  }
  return s;
}

export function setSettings(patch) {
  const stmt = db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(patch)) {
    if (k in DEFAULT_SETTINGS) stmt.run(k, JSON.stringify(v));
  }
  return getSettings();
}

export function getSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const row = db.prepare("SELECT value FROM settings WHERE key = '__jwt'").get();
  if (row) return JSON.parse(row.value);
  const secret = crypto.randomBytes(48).toString('hex');
  db.prepare("INSERT INTO settings(key, value) VALUES('__jwt', ?)").run(JSON.stringify(secret));
  return secret;
}

/** Run fn inside a transaction. DatabaseSync is synchronous, so this is atomic per request. */
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
