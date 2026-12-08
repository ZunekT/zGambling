// Rewards engine: rakeback, reload bonuses, rank rewards, daily wheel, missions, achievements,
// progressive jackpot, daily wager race, promo codes, tips, rain, notifications, referrals and play limits.
// Everything that reacts to a settled bet runs inside that bet's transaction via onBet().
import crypto from 'node:crypto';
import { db, tx, getSettings } from './db.js';
import { HttpError } from './auth.js';
import { RANKS, rankIndexFor, rankInfo } from './vip.js';
import { broadcast, pushTo, onlineCount, setInitExtra } from './live.js';
import { systemChat } from './chat.js';

const DAY = 86_400_000;
const toCents = (c) => Math.round(Number(c) * 100);
const fromCents = (c) => Math.round(c) / 100;
const fmt = (coins) => Number(coins).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const dayStartOf = (key) => Date.parse(`${key}T00:00:00Z`);

const getUser = db.prepare('SELECT * FROM users WHERE id = ?');
const getUserByName = db.prepare('SELECT * FROM users WHERE username = ?');
const creditStmt = db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?');
const debitStmt = db.prepare('UPDATE users SET balance = balance - ? WHERE id = ? AND balance >= ?');
const logTx = db.prepare('INSERT INTO transactions(user_id, kind, amount, reason, created_at) VALUES(?, ?, ?, ?, ?)');
const sumSince = db.prepare('SELECT COALESCE(SUM(amount),0) AS w, COALESCE(SUM(payout),0) AS p, COUNT(*) AS n FROM bets WHERE user_id = ? AND created_at >= ?');

function credit(userId, cents, kind, reason) {
  cents = Math.floor(cents);
  if (cents <= 0) return 0;
  creditStmt.run(cents, userId);
  logTx.run(userId, kind, cents, reason, Date.now());
  return cents;
}

const CARD_GAMES = new Set(['blackjack', 'hilo', 'videopoker', 'baccarat', 'dragontiger', 'threecard', 'holdem', 'war', 'reddog', 'andarbahar', 'deuces']);
const GAME_NAMES = {
  mines: 'Mines', crossing: 'Crossing', coinflip: 'Coinflip', diamonds: 'Diamonds', plinko: 'Plinko', limbo: 'Limbo', dice: 'Dice', wheel: 'Wheel',
  crash: 'Crash', blackjack: 'Blackjack', roulette: 'Roulette', tower: 'Tower', hilo: 'Hi-Lo', videopoker: 'Video Poker', keno: 'Keno', cases: 'Cases',
  pump: 'Pump', baccarat: 'Baccarat', scratch: 'Scratch', penalty: 'Penalty', darts: 'Darts', sicbo: 'Sic Bo', cups: 'Cups', derby: 'Drone Derby',
  dragontiger: 'Dragon Tiger', rps: 'Rock Paper Scissors',
};
const gameName = (g) => GAME_NAMES[g] ?? (g.startsWith('slot:') ? g.slice(5).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') : g);

/* ================================================================== notifications */
const insNotif = db.prepare('INSERT INTO notifications(user_id, kind, title, body, link, created_at) VALUES(?,?,?,?,?,?)');
export function notify(userId, kind, title, body = '', link = null) {
  const time = Date.now();
  const r = insNotif.run(userId, kind, title, body, link, time);
  const n = { id: Number(r.lastInsertRowid), kind, title, body, link, time, read: false };
  setImmediate(() => pushTo(userId, 'notify', n));
  return n;
}
export function listNotifications(userId) {
  const items = db
    .prepare('SELECT id, kind, title, body, link, created_at AS time, read FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40')
    .all(userId)
    .map((n) => ({ ...n, read: !!n.read }));
  const unread = db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0').get(userId).n;
  return { items, unread };
}
export const markNotificationsRead = (userId) => db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0').run(userId);

/* ================================================================== achievements */
// tier: common | rare | epic | legendary — `test` runs on every settled bet; `event` ones are unlocked by other actions
export const ACHIEVEMENTS = [
  { key: 'first_bet', name: 'Chips down', desc: 'Place your first bet', reward: 10, tier: 'common', test: (c) => c.betsAfter >= 1 },
  { key: 'first_win', name: "Beginner's luck", desc: 'Win a bet', reward: 10, tier: 'common', test: (c) => c.payout > c.amount },
  { key: 'mult_10', name: 'Tenfold', desc: 'Land a 10× win', reward: 50, tier: 'common', test: (c) => c.multiplier >= 10 },
  { key: 'mult_100', name: 'Centurion', desc: 'Land a 100× win', reward: 250, tier: 'rare', test: (c) => c.multiplier >= 100 },
  { key: 'mult_1000', name: 'Four digits', desc: 'Land a 1,000× win', reward: 1500, tier: 'epic', test: (c) => c.multiplier >= 1000 },
  { key: 'big_win', name: 'Payday', desc: 'Collect 10,000 coins from a single bet', reward: 500, tier: 'rare', test: (c) => c.payout >= 1_000_000 },
  { key: 'bets_100', name: 'Regular', desc: 'Place 100 bets', reward: 50, tier: 'common', test: (c) => c.betsAfter >= 100 },
  { key: 'bets_1000', name: 'Fixture', desc: 'Place 1,000 bets', reward: 300, tier: 'rare', test: (c) => c.betsAfter >= 1000 },
  { key: 'bets_10000', name: 'Part of the furniture', desc: 'Place 10,000 bets', reward: 3000, tier: 'epic', test: (c) => c.betsAfter >= 10000 },
  { key: 'wager_10k', name: 'High roller', desc: 'Wager 10,000 coins in total', reward: 100, tier: 'common', test: (c) => c.wagerAfter >= 1_000_000 },
  { key: 'wager_100k', name: 'Whale watch', desc: 'Wager 100,000 coins in total', reward: 1000, tier: 'rare', test: (c) => c.wagerAfter >= 10_000_000 },
  { key: 'wager_1m', name: 'Seven figures', desc: 'Wager 1,000,000 coins in total', reward: 10000, tier: 'epic', test: (c) => c.wagerAfter >= 100_000_000 },
  { key: 'streak_5', name: 'On fire', desc: 'Win 5 bets in a row', reward: 100, tier: 'rare', test: (c) => c.winStreak >= 5 },
  { key: 'streak_10', name: 'Untouchable', desc: 'Win 10 bets in a row', reward: 1000, tier: 'epic', test: (c) => c.winStreak >= 10 },
  { key: 'cold_10', name: 'Cold hands', desc: 'Lose 10 bets in a row', reward: 50, tier: 'common', test: (c) => c.lossStreak >= 10 },
  { key: 'explorer_10', name: 'Explorer', desc: 'Play 10 different games', reward: 100, tier: 'common', test: (c) => (c.counters.games?.length ?? 0) >= 10 },
  { key: 'explorer_30', name: 'Globetrotter', desc: 'Play 30 different games', reward: 500, tier: 'rare', test: (c) => (c.counters.games?.length ?? 0) >= 30 },
  { key: 'explorer_60', name: 'Completionist', desc: 'Play 60 different games', reward: 2500, tier: 'epic', test: (c) => (c.counters.games?.length ?? 0) >= 60 },
  { key: 'slots_100', name: 'Reel deal', desc: 'Spin slot machines 100 times', reward: 100, tier: 'common', test: (c) => (c.counters.slots ?? 0) >= 100 },
  { key: 'cards_100', name: 'Card shark', desc: 'Play 100 hands in the card room', reward: 150, tier: 'rare', test: (c) => (c.counters.cards ?? 0) >= 100 },
  { key: 'blackjack', name: 'Natural', desc: 'Get dealt a blackjack', reward: 50, tier: 'common', test: (c) => c.game === 'blackjack' && c.multiplier === 2.5 },
  { key: 'royal', name: 'Royalty', desc: 'Hit a royal flush in video poker', reward: 2500, tier: 'legendary', test: (c) => (c.game === 'videopoker' || c.game === 'deuces') && c.multiplier >= 800 },
  { key: 'moonshot', name: 'Moonshot', desc: 'Cash out a crash at 10× or higher', reward: 150, tier: 'rare', test: (c) => c.game === 'crash' && c.multiplier >= 10 },
  { key: 'summit', name: 'Summit', desc: 'Clear all nine floors of the tower', reward: 500, tier: 'epic', test: (c) => c.game === 'tower' && c.details?.level === 9 && c.multiplier > 0 },
  { key: 'perfect_five', name: 'Perfect five', desc: 'Score all five penalties', reward: 300, tier: 'rare', test: (c) => c.game === 'penalty' && c.details?.goals === 5 },
  { key: 'night_owl', name: 'Night owl', desc: 'Place a bet between 3 and 4 am (UTC)', reward: 25, tier: 'common', test: () => new Date().getUTCHours() === 3 },
  { key: 'rank_gold', name: 'Golden', desc: 'Reach Gold rank', reward: 0, tier: 'rare', event: 'rank' },
  { key: 'rank_platinum', name: 'Platinum standard', desc: 'Reach Platinum rank', reward: 0, tier: 'epic', event: 'rank' },
  { key: 'rank_diamond', name: 'Diamond hands', desc: 'Reach Diamond rank', reward: 0, tier: 'legendary', event: 'rank' },
  { key: 'rank_obsidian', name: 'Obsidian', desc: 'Reach the top rank', reward: 0, tier: 'legendary', event: 'rank' },
  { key: 'jackpot', name: 'Jackpot!', desc: 'Win the progressive jackpot', reward: 0, tier: 'legendary', event: 'jackpot' },
  { key: 'podium', name: 'Podium', desc: 'Finish top 3 in a daily race', reward: 0, tier: 'epic', event: 'race' },
  { key: 'chatter', name: 'Say something', desc: 'Send your first chat message', reward: 10, tier: 'common', event: 'chat' },
  { key: 'generous', name: 'Generous', desc: 'Tip another player', reward: 25, tier: 'common', event: 'tip' },
  { key: 'rain', name: 'Singing in the rain', desc: 'Catch a rain in the chat', reward: 10, tier: 'common', event: 'rain' },
  { key: 'rainmaker', name: 'Rainmaker', desc: 'Make it rain on the floor', reward: 50, tier: 'rare', event: 'rain' },
  { key: 'promo', name: 'Code breaker', desc: 'Redeem a promo code', reward: 10, tier: 'common', event: 'promo' },
  { key: 'payday', name: 'Pay yourself', desc: 'Claim rakeback', reward: 10, tier: 'common', event: 'rakeback' },
  { key: 'spin_doctor', name: 'Spin doctor', desc: 'Spin the daily wheel', reward: 10, tier: 'common', event: 'wheel' },
  { key: 'busy_bee', name: 'Busy bee', desc: 'Complete 10 daily missions', reward: 250, tier: 'rare', event: 'mission' },
  { key: 'ambassador', name: 'Ambassador', desc: 'Bring a friend with your referral code', reward: 100, tier: 'rare', event: 'referral' },
];
const ACH_BY_KEY = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a]));
const BET_ACHIEVEMENTS = ACHIEVEMENTS.filter((a) => a.test);
const selAch = db.prepare('SELECT key, unlocked_at FROM achievements WHERE user_id = ?');
const insAch = db.prepare('INSERT OR IGNORE INTO achievements(user_id, key, unlocked_at) VALUES(?,?,?)');
const achCache = new Map();
function achSet(userId) {
  let s = achCache.get(userId);
  if (!s) {
    s = new Set(selAch.all(userId).map((r) => r.key));
    achCache.set(userId, s);
  }
  return s;
}
export const forgetUser = (userId) => {
  achCache.delete(userId);
  missionCache.delete(userId);
};

/** Unlock an achievement (idempotent). Must run inside a transaction when it pays a reward. */
export function unlock(userId, key) {
  const a = ACH_BY_KEY[key];
  if (!a) return null;
  const set = achSet(userId);
  if (set.has(key)) return null;
  const r = insAch.run(userId, key, Date.now());
  set.add(key);
  if (!r.changes) return null;
  if (a.reward) credit(userId, toCents(a.reward), 'achievement', `Achievement: ${a.name}`);
  notify(userId, 'achievement', `Achievement unlocked · ${a.name}`, a.reward ? `${a.desc} · +${fmt(a.reward)} coins` : a.desc, '/rewards#achievements');
  return { key, name: a.name, desc: a.desc, reward: a.reward, tier: a.tier };
}

export function achievementsFor(userId) {
  const got = new Map(selAch.all(userId).map((r) => [r.key, r.unlocked_at]));
  const owners = db.prepare('SELECT key, COUNT(*) AS n FROM achievements GROUP BY key').all();
  const players = Math.max(1, db.prepare('SELECT COUNT(*) AS n FROM users').get().n);
  const share = Object.fromEntries(owners.map((o) => [o.key, o.n / players]));
  return ACHIEVEMENTS.map((a) => ({ key: a.key, name: a.name, desc: a.desc, reward: a.reward, tier: a.tier, unlockedAt: got.get(a.key) ?? null, share: share[a.key] ?? 0 }));
}

/* ================================================================== missions */
const MISSION_POOL = [
  { key: 'bets', tiers: [25, 50, 100], reward: [30, 50, 90], title: (m) => `Place ${m.target} bets` },
  { key: 'wager', tiers: [250, 750, 2000], scale: true, coins: true, reward: [30, 60, 120], title: (m) => `Wager ${fmt(m.target / 100)} coins` },
  { key: 'mult', tiers: [5, 10, 25], reward: [30, 60, 120], title: (m) => `Land a ${m.param}× win` },
  { key: 'game', tiers: [10, 20, 30], reward: [30, 50, 80], title: (m) => `Play ${m.target} rounds of ${gameName(m.param)}` },
  { key: 'slots', tiers: [25, 50, 100], reward: [30, 50, 90], title: (m) => `Spin any slot ${m.target} times` },
  { key: 'cards', tiers: [10, 20, 40], reward: [30, 50, 90], title: (m) => `Play ${m.target} hands in the card room` },
  { key: 'streak', tiers: [3, 4, 5], reward: [40, 70, 120], title: (m) => `Win ${m.target} bets in a row` },
  { key: 'payout', tiers: [200, 600, 1500], scale: true, coins: true, reward: [30, 60, 120], title: (m) => `Collect ${fmt(m.target / 100)} coins in winnings` },
];
const MISSION_GAMES = Object.keys(GAME_NAMES);
const selMissions = db.prepare('SELECT * FROM missions WHERE user_id = ? AND day = ? ORDER BY slot');
const insMission = db.prepare('INSERT OR IGNORE INTO missions(user_id, day, slot, key, param, target, progress, reward, claimed) VALUES(?,?,?,?,?,?,0,?,0)');
const updMission = db.prepare('UPDATE missions SET progress = ? WHERE user_id = ? AND day = ? AND slot = ?');
const missionCache = new Map();

function seededInts(seed, n) {
  const h = crypto.createHash('sha256').update(seed).digest();
  return Array.from({ length: n }, (_, i) => h.readUInt16BE((i * 2) % 30));
}

function missionsRows(userId, rankIndex) {
  const day = dayKey();
  const c = missionCache.get(userId);
  if (c && c.day === day) return c.rows;
  let rows = selMissions.all(userId, day);
  if (!rows.length) {
    const r = seededInts(`missions:${userId}:${day}`, 9);
    const pool = MISSION_POOL.slice();
    const mult = RANKS[rankIndex].daily;
    for (let slot = 0; slot < 3; slot++) {
      const t = pool.splice(r[slot] % pool.length, 1)[0];
      const tier = r[slot + 3] % 3;
      let target = t.tiers[tier];
      let param = null;
      if (t.key === 'mult') (param = String(target)), (target = 1);
      if (t.key === 'game') param = MISSION_GAMES[r[slot + 6] % MISSION_GAMES.length];
      if (t.scale) target = Math.round(target * mult);
      if (t.coins) target *= 100;
      insMission.run(userId, day, slot, t.key, param, target, Math.round(t.reward[tier] * mult));
    }
    rows = selMissions.all(userId, day);
  }
  missionCache.set(userId, { day, rows });
  return rows;
}

const missionView = (m) => {
  const t = MISSION_POOL.find((p) => p.key === m.key);
  const coins = !!t?.coins;
  return {
    slot: m.slot, key: m.key, title: t ? t.title(m) : m.key, param: m.param,
    target: coins ? m.target / 100 : m.target, progress: coins ? Math.floor(m.progress) / 100 : m.progress,
    reward: m.reward, claimed: !!m.claimed, done: m.progress >= m.target,
  };
};

function progressMissions(userId, rankIndex, b) {
  const done = [];
  for (const m of missionsRows(userId, rankIndex)) {
    if (m.claimed || m.progress >= m.target) continue;
    let p = m.progress;
    switch (m.key) {
      case 'bets': p += 1; break;
      case 'wager': p += b.amount; break;
      case 'mult': if (b.multiplier >= Number(m.param)) p = m.target; break;
      case 'game': if (b.game === m.param) p += 1; break;
      case 'slots': if (b.game.startsWith('slot:')) p += 1; break;
      case 'cards': if (CARD_GAMES.has(b.game)) p += 1; break;
      case 'streak': p = Math.max(p, Math.min(m.target, b.winStreak)); break;
      case 'payout': p += b.payout; break;
    }
    p = Math.min(m.target, p);
    if (p !== m.progress) {
      m.progress = p;
      updMission.run(p, userId, m.day, m.slot);
      if (p >= m.target) {
        const v = missionView(m);
        done.push(v);
        notify(userId, 'mission', `Mission complete · ${v.title}`, `Claim ${fmt(v.reward)} coins in Rewards`, '/rewards#missions');
      }
    }
  }
  return done;
}

export function missionsFor(userId) {
  const u = getUser.get(userId);
  return missionsRows(userId, rankIndexFor(u.total_wagered)).map(missionView);
}

export function claimMission(userId, slot) {
  return tx(() => {
    const u = getUser.get(userId);
    const m = missionsRows(userId, rankIndexFor(u.total_wagered)).find((x) => x.slot === Number(slot));
    if (!m) throw new HttpError(404, 'No such mission');
    if (m.claimed) throw new HttpError(400, 'Already claimed');
    if (m.progress < m.target) throw new HttpError(400, 'Mission not complete yet');
    db.prepare('UPDATE missions SET claimed = 1 WHERE user_id = ? AND day = ? AND slot = ?').run(userId, m.day, m.slot);
    m.claimed = 1;
    credit(userId, toCents(m.reward), 'mission', `Mission: ${missionView(m).title}`);
    const counters = readCounters(u);
    counters.missions = (counters.missions ?? 0) + 1;
    db.prepare('UPDATE users SET counters = ? WHERE id = ?').run(JSON.stringify(counters), userId);
    const achievements = counters.missions >= 10 ? [unlock(userId, 'busy_bee')].filter(Boolean) : [];
    return { reward: m.reward, achievements };
  });
}

const readCounters = (u) => {
  try {
    return JSON.parse(u.counters || '{}');
  } catch {
    return {};
  }
};

/* ================================================================== jackpot */
const JP_KEY = '__jackpot';
let jackpot = null; // cents
let jpDirty = false;
const insJackpotWin = db.prepare('INSERT INTO jackpot_wins(user_id, username, game, amount, created_at) VALUES(?,?,?,?,?)');
function jp() {
  if (jackpot === null) {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(JP_KEY);
    jackpot = row ? JSON.parse(row.value) : toCents(getSettings().jackpotSeed);
  }
  return jackpot;
}
function persistJackpot() {
  db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(JP_KEY, JSON.stringify(jackpot));
}
setInterval(() => {
  if (!jpDirty) return;
  jpDirty = false;
  persistJackpot();
  broadcast('jackpot', { amount: fromCents(Math.floor(jackpot)) });
}, 2500).unref();
export const jackpotAmount = () => fromCents(Math.floor(jp()));
export function setJackpot(coins) {
  jackpot = toCents(coins);
  persistJackpot();
  broadcast('jackpot', { amount: fromCents(jackpot) });
}
export function jackpotSummary() {
  const recent = db.prepare('SELECT username, game, amount, created_at AS time FROM jackpot_wins ORDER BY id DESC LIMIT 8').all();
  const s = getSettings();
  return { amount: jackpotAmount(), enabled: s.jackpotEnabled, odds: s.jackpotOdds, recent: recent.map((r) => ({ ...r, game: gameName(r.game), amount: fromCents(r.amount) })) };
}

function hmacFloat(serverSeed, clientSeed, nonce, salt) {
  const h = crypto.createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${salt}`).digest();
  return h.readUInt32BE(0) / 2 ** 32;
}

/* ================================================================== the bet hook */
const updAfterBet = db.prepare(
  'UPDATE users SET rakeback = rakeback + ?, win_streak = ?, loss_streak = ?, best_streak = ?, best_multiplier = ?, biggest_win = ?, counters = ? WHERE id = ?',
);
const addRef = db.prepare('UPDATE users SET ref_earned = ref_earned + ? WHERE id = ?');

/**
 * Called by finishBet inside the bet's transaction, after the stake/payout were settled.
 * `before` is the user row before settlement. Returns extras for the bet response.
 */
export function onBet({ before, game, amount, payout, multiplier, nonce, details, edge }) {
  const s = getSettings();
  const userId = before.id;
  const out = {};
  const rIdx = rankIndexFor(before.total_wagered);
  const wagerAfter = before.total_wagered + amount;
  const rIdxAfter = rankIndexFor(wagerAfter);
  const win = payout > amount;
  const loss = payout < amount;
  const winStreak = win ? before.win_streak + 1 : loss ? 0 : before.win_streak;
  const lossStreak = loss ? before.loss_streak + 1 : win ? 0 : before.loss_streak;
  const counters = readCounters(before);
  if (game.startsWith('slot:')) counters.slots = (counters.slots ?? 0) + 1;
  if (CARD_GAMES.has(game)) counters.cards = (counters.cards ?? 0) + 1;
  const games = counters.games ?? [];
  if (!games.includes(game)) counters.games = [...games, game];
  const effEdge = Math.max(edge ?? 0.01, 0.005);
  const rb = s.rakebackEnabled ? amount * effEdge * RANKS[rIdx].rakeback : 0;
  updAfterBet.run(
    rb, winStreak, lossStreak, Math.max(before.best_streak, winStreak), Math.max(before.best_multiplier, multiplier),
    Math.max(before.biggest_win, payout), JSON.stringify(counters), userId,
  );
  out.rakeback = Math.floor(before.rakeback + rb) / 100;

  if (before.referred_by && s.referralsEnabled) addRef.run(amount * effEdge * 0.25, before.referred_by);

  if (s.missionsEnabled) {
    const done = progressMissions(userId, rIdx, { game, amount, payout, multiplier, winStreak });
    if (done.length) out.missions = done;
  }

  const ctx = { game, amount, payout, multiplier, details, betsAfter: before.bets_count + 1, wagerAfter, winStreak, lossStreak, counters };
  const unlocked = [];
  const have = achSet(userId);
  for (const a of BET_ACHIEVEMENTS) {
    if (have.has(a.key)) continue;
    let ok = false;
    try {
      ok = a.test(ctx);
    } catch {
      ok = false;
    }
    if (ok) {
      const u = unlock(userId, a.key);
      if (u) unlocked.push(u);
    }
  }

  if (rIdxAfter > rIdx) {
    const r = RANKS[rIdxAfter];
    let pending = 0;
    for (let i = Math.max(before.vip_claimed, rIdx) + 1; i <= rIdxAfter; i++) pending += RANKS[i].reward;
    out.rankUp = { index: rIdxAfter, key: r.key, name: r.name, color: r.color, reward: pending };
    notify(userId, 'rank', `New rank · ${r.name}`, pending ? `Claim ${fmt(pending)} coins for reaching it in Rewards` : 'Your perks just went up', '/vip');
    for (const [k, min] of [['rank_gold', 3], ['rank_platinum', 4], ['rank_diamond', 7], ['rank_obsidian', 10]]) {
      if (rIdxAfter < min) continue;
      const u = unlock(userId, k);
      if (u) unlocked.push(u);
    }
    if (rIdxAfter >= 3) setImmediate(() => systemChat(`${before.username} reached ${r.name}.`));
  }

  if (s.jackpotEnabled) {
    jp();
    jackpot += amount * s.jackpotRate;
    jpDirty = true;
    const chance = Math.min(0.05, amount / 100 / Math.max(1000, s.jackpotOdds));
    if (nonce !== undefined && nonce !== null && hmacFloat(before.server_seed, before.client_seed, nonce, 'jackpot') < chance) {
      const won = Math.floor(jackpot);
      credit(userId, won, 'jackpot', `Jackpot on ${gameName(game)}`);
      insJackpotWin.run(userId, before.username, game, won, Date.now());
      jackpot = toCents(s.jackpotSeed);
      persistJackpot();
      out.jackpot = { amount: fromCents(won) };
      const u = unlock(userId, 'jackpot');
      if (u) unlocked.push(u);
      notify(userId, 'jackpot', `JACKPOT · ${fmt(fromCents(won))} coins`, `Hit on ${gameName(game)}`, '/rewards');
      setImmediate(() => {
        broadcast('jackpot_win', { user: before.username, game: gameName(game), amount: fromCents(won) });
        broadcast('jackpot', { amount: fromCents(jackpot) });
        systemChat(`${before.username} hit the JACKPOT on ${gameName(game)} for ${fmt(fromCents(won))} coins!`);
      });
    }
  }

  if (unlocked.length) out.achievements = unlocked;
  return out;
}

/* ================================================================== play limits */
export function assertCanBet(userId, stakeCents) {
  const u = getUser.get(userId);
  if (!u) return;
  if (u.excluded_until > Date.now()) {
    throw new HttpError(403, `Self-exclusion is active until ${new Date(u.excluded_until).toISOString().slice(0, 16).replace('T', ' ')} UTC`);
  }
  if (!u.limit_wager && !u.limit_loss) return;
  const t = sumSince.get(userId, dayStartOf(dayKey()));
  if (u.limit_wager && t.w + stakeCents > u.limit_wager) throw new HttpError(403, `Daily wager limit reached (${fmt(fromCents(u.limit_wager))} coins)`);
  if (u.limit_loss && t.w - t.p + stakeCents > u.limit_loss) throw new HttpError(403, `Daily loss limit reached (${fmt(fromCents(u.limit_loss))} coins)`);
}

export function limitsFor(userId) {
  const u = getUser.get(userId);
  const t = sumSince.get(userId, dayStartOf(dayKey()));
  return {
    dailyWager: fromCents(u.limit_wager), dailyLoss: fromCents(u.limit_loss), excludedUntil: u.excluded_until,
    today: { wagered: fromCents(t.w), net: fromCents(t.p - t.w), bets: t.n },
  };
}

export function setLimits(userId, { dailyWager, dailyLoss, excludeDays }) {
  const u = getUser.get(userId);
  if (u.excluded_until > Date.now()) throw new HttpError(403, 'Limits cannot be changed during a self-exclusion');
  const w = Math.max(0, toCents(dailyWager ?? fromCents(u.limit_wager)) || 0);
  const l = Math.max(0, toCents(dailyLoss ?? fromCents(u.limit_loss)) || 0);
  const days = Math.max(0, Math.min(365, Math.floor(Number(excludeDays) || 0)));
  db.prepare('UPDATE users SET limit_wager = ?, limit_loss = ?, excluded_until = ? WHERE id = ?').run(w, l, days ? Date.now() + days * DAY : u.excluded_until, userId);
  return limitsFor(userId);
}

/* ================================================================== reloads, rakeback, rank rewards, wheel */
export const WHEEL = [
  { v: 5, w: 26 }, { v: 10, w: 22 }, { v: 15, w: 16 }, { v: 25, w: 12 }, { v: 40, w: 9 },
  { v: 75, w: 6 }, { v: 150, w: 4 }, { v: 300, w: 2.5 }, { v: 750, w: 1.2 }, { v: 2500, w: 0.3 },
];

function reloadState(u, s) {
  const r = RANKS[rankIndexFor(u.total_wagered)];
  const now = Date.now();
  const w7 = sumSince.get(u.id, now - 7 * DAY);
  const w30 = sumSince.get(u.id, now - 30 * DAY);
  const netLoss = Math.max(0, w7.w - w7.p);
  return {
    daily: { amount: Math.round(s.dailyBonus * r.daily), nextAt: u.last_bonus_at + DAY, mult: r.daily },
    weekly: { rate: r.weekly, base: fromCents(w7.w), amount: fromCents(Math.floor(w7.w * r.weekly)), nextAt: u.last_weekly_at + 7 * DAY, eligible: r.weekly > 0 },
    monthly: { rate: r.monthly, base: fromCents(w30.w), amount: fromCents(Math.floor(w30.w * r.monthly)), nextAt: u.last_monthly_at + 30 * DAY, eligible: r.monthly > 0 },
    cashback: { rate: r.cashback, base: fromCents(netLoss), amount: fromCents(Math.floor(netLoss * r.cashback)), nextAt: u.last_cashback_at + 7 * DAY, eligible: r.cashback > 0 },
    wheel: { nextAt: u.last_wheel_at + DAY, mult: r.wheel, segments: WHEEL.map((x) => x.v * r.wheel) },
  };
}

export function rewardsSummary(userId) {
  const s = getSettings();
  const u = getUser.get(userId);
  const rank = rankInfo(u.total_wagered);
  const pendingRanks = [];
  for (let i = u.vip_claimed + 1; i <= rank.index; i++) pendingRanks.push({ index: i, name: RANKS[i].name, reward: RANKS[i].reward });
  const unlocked = achSet(userId).size;
  return {
    rank,
    perks: RANKS[rank.index],
    rakeback: { enabled: s.rakebackEnabled, available: Math.floor(u.rakeback) / 100, rate: RANKS[rank.index].rakeback, claimed: fromCents(u.rakeback_claimed) },
    reloads: { enabled: s.reloadsEnabled, ...reloadState(u, s) },
    rankRewards: { available: pendingRanks.reduce((a, r) => a + r.reward, 0), pending: pendingRanks },
    missions: s.missionsEnabled ? missionsFor(userId) : [],
    achievements: { unlocked, total: ACHIEVEMENTS.length },
    referral: s.referralsEnabled ? referralSummary(userId) : null,
    jackpot: { amount: jackpotAmount(), enabled: s.jackpotEnabled },
  };
}

export function claimDaily(userId) {
  const s = getSettings();
  return tx(() => {
    const u = getUser.get(userId);
    if (Date.now() < u.last_bonus_at + DAY) throw new HttpError(400, 'Daily bonus not ready yet');
    const amount = Math.round(s.dailyBonus * RANKS[rankIndexFor(u.total_wagered)].daily);
    db.prepare('UPDATE users SET last_bonus_at = ? WHERE id = ?').run(Date.now(), userId);
    credit(userId, toCents(amount), 'bonus', 'Daily bonus');
    return amount;
  });
}

export function claimReload(userId, kind) {
  const s = getSettings();
  if (!s.reloadsEnabled) throw new HttpError(403, 'Reload bonuses are switched off');
  const col = { weekly: 'last_weekly_at', monthly: 'last_monthly_at', cashback: 'last_cashback_at' }[kind];
  if (!col) throw new HttpError(400, 'Unknown bonus');
  return tx(() => {
    const u = getUser.get(userId);
    const st = reloadState(u, s)[kind];
    if (!st.eligible) throw new HttpError(403, `Your rank does not unlock the ${kind} bonus yet`);
    if (Date.now() < st.nextAt) throw new HttpError(400, 'Not ready yet');
    const cents = toCents(st.amount);
    if (cents < 100) throw new HttpError(400, kind === 'cashback' ? 'No net losses to refund this week' : 'Wager a little more first — the bonus is under 1 coin');
    db.prepare(`UPDATE users SET ${col} = ? WHERE id = ?`).run(Date.now(), userId);
    credit(userId, cents, kind, `${kind[0].toUpperCase()}${kind.slice(1)} bonus`);
    return fromCents(cents);
  });
}

export function claimRakeback(userId) {
  const s = getSettings();
  if (!s.rakebackEnabled) throw new HttpError(403, 'Rakeback is switched off');
  return tx(() => {
    const u = getUser.get(userId);
    const cents = Math.floor(u.rakeback);
    if (cents < 1) throw new HttpError(400, 'Nothing to claim yet');
    db.prepare('UPDATE users SET rakeback = rakeback - ?, rakeback_claimed = rakeback_claimed + ? WHERE id = ?').run(cents, cents, userId);
    credit(userId, cents, 'rakeback', 'Rakeback');
    const achievements = [unlock(userId, 'payday')].filter(Boolean);
    return { amount: fromCents(cents), achievements };
  });
}

export function claimRankRewards(userId) {
  return tx(() => {
    const u = getUser.get(userId);
    const idx = rankIndexFor(u.total_wagered);
    if (idx <= u.vip_claimed) throw new HttpError(400, 'No rank rewards waiting');
    let total = 0;
    for (let i = u.vip_claimed + 1; i <= idx; i++) total += RANKS[i].reward;
    db.prepare('UPDATE users SET vip_claimed = ? WHERE id = ?').run(idx, userId);
    credit(userId, toCents(total), 'rank', `Rank reward: ${RANKS[idx].name}`);
    return total;
  });
}

export function spinWheel(userId) {
  const s = getSettings();
  if (!s.reloadsEnabled) throw new HttpError(403, 'The daily wheel is switched off');
  return tx(() => {
    const u = getUser.get(userId);
    if (Date.now() < u.last_wheel_at + DAY) throw new HttpError(400, 'The wheel recharges once a day');
    const total = WHEEL.reduce((a, x) => a + x.w, 0);
    let r = (crypto.randomInt(0, 1_000_000) / 1_000_000) * total;
    let index = 0;
    while (index < WHEEL.length - 1 && (r -= WHEEL[index].w) >= 0) index++;
    const mult = RANKS[rankIndexFor(u.total_wagered)].wheel;
    const amount = Math.round(WHEEL[index].v * mult);
    db.prepare('UPDATE users SET last_wheel_at = ? WHERE id = ?').run(Date.now(), userId);
    credit(userId, toCents(amount), 'wheel', 'Daily wheel');
    const achievements = [unlock(userId, 'spin_doctor')].filter(Boolean);
    return { index, amount, achievements };
  });
}

/* ================================================================== daily race */
const RACE_SPLIT = [0.3, 0.18, 0.12, 0.09, 0.07, 0.06, 0.05, 0.05, 0.04, 0.04];
const raceStmt = db.prepare(
  'SELECT b.user_id AS id, u.username, u.total_wagered AS tw, SUM(b.amount) AS w FROM bets b JOIN users u ON u.id = b.user_id WHERE b.created_at >= ? AND b.created_at < ? AND u.banned = 0 GROUP BY b.user_id ORDER BY w DESC LIMIT ?',
);
const raceMine = db.prepare('SELECT COALESCE(SUM(amount),0) AS w FROM bets WHERE user_id = ? AND created_at >= ? AND created_at < ?');
const raceAhead = db.prepare('SELECT COUNT(*) AS n FROM (SELECT user_id, SUM(amount) AS w FROM bets WHERE created_at >= ? AND created_at < ? GROUP BY user_id) WHERE w > ?');
function standings(day, limit = 10) {
  const start = dayStartOf(day);
  return raceStmt.all(start, start + DAY, limit);
}
let raceCache = { at: 0, day: '', rows: [] };
export function raceSummary(userId) {
  const s = getSettings();
  const day = dayKey();
  const start = dayStartOf(day);
  if (raceCache.day !== day || Date.now() - raceCache.at > 4000) raceCache = { at: Date.now(), day, rows: standings(day) };
  const split = RACE_SPLIT.map((p) => Math.floor(s.racePrize * p));
  const prev = db.prepare("SELECT * FROM races WHERE results != '[]' ORDER BY day DESC LIMIT 1").get();
  let me = null;
  if (userId) {
    const w = raceMine.get(userId, start, start + DAY).w;
    me = { wagered: fromCents(w), position: w > 0 ? raceAhead.get(start, start + DAY, w).n + 1 : null };
  }
  return {
    enabled: s.raceEnabled, day, endsAt: start + DAY, prize: s.racePrize, split,
    standings: raceCache.rows.map((r, i) => ({ position: i + 1, username: r.username, wagered: fromCents(r.w), prize: split[i] ?? 0, rank: rankInfo(r.tw).key })),
    me,
    previous: prev ? { day: prev.day, prize: fromCents(prev.prize), results: JSON.parse(prev.results) } : null,
  };
}

function payRaces() {
  const s = getSettings();
  if (!s.raceEnabled) return;
  for (let back = 1; back <= 3; back++) {
    const day = dayKey(Date.now() - back * DAY);
    if (db.prepare('SELECT 1 FROM races WHERE day = ?').get(day)) continue;
    const rows = standings(day);
    const results = tx(() => {
      if (db.prepare('SELECT 1 FROM races WHERE day = ?').get(day)) return null;
      const res = rows.map((r, i) => {
        const prize = toCents(Math.floor(s.racePrize * RACE_SPLIT[i]));
        credit(r.id, prize, 'race', `Daily race ${day}: #${i + 1}`);
        notify(r.id, 'race', `Daily race · you finished #${i + 1}`, `+${fmt(fromCents(prize))} coins for wagering ${fmt(fromCents(r.w))}`, '/leaderboard');
        if (i < 3) unlock(r.id, 'podium');
        return { position: i + 1, username: r.username, wagered: fromCents(r.w), prize: fromCents(prize) };
      });
      db.prepare('INSERT INTO races(day, prize, paid_at, results) VALUES(?,?,?,?)').run(day, toCents(s.racePrize), Date.now(), JSON.stringify(res));
      return res;
    });
    if (results?.length) setImmediate(() => systemChat(`Daily race ${day} is settled — ${results[0].username} takes first place and ${fmt(results[0].prize)} coins.`));
  }
}
setInterval(() => {
  try {
    payRaces();
  } catch (e) {
    console.error('race payout failed', e);
  }
}, 60_000).unref();
setTimeout(() => {
  try {
    payRaces();
  } catch (e) {
    console.error('race payout failed', e);
  }
}, 4000).unref();

/* ================================================================== promo codes */
export function redeemPromo(userId, raw) {
  const code = String(raw ?? '').trim();
  if (!/^[\w-]{3,32}$/.test(code)) throw new HttpError(400, 'Enter a valid code');
  return tx(() => {
    const p = db.prepare('SELECT * FROM promo_codes WHERE code = ?').get(code);
    if (!p) throw new HttpError(404, 'That code does not exist');
    if (p.expires_at && p.expires_at < Date.now()) throw new HttpError(400, 'That code has expired');
    if (p.uses >= p.max_uses) throw new HttpError(400, 'That code has been fully claimed');
    const u = getUser.get(userId);
    if (rankIndexFor(u.total_wagered) < p.min_rank) throw new HttpError(403, `This code needs ${RANKS[p.min_rank].name} rank`);
    if (db.prepare('SELECT 1 FROM promo_redemptions WHERE code = ? AND user_id = ?').get(p.code, userId)) throw new HttpError(400, 'You already used this code');
    db.prepare('INSERT INTO promo_redemptions(code, user_id, created_at) VALUES(?,?,?)').run(p.code, userId, Date.now());
    db.prepare('UPDATE promo_codes SET uses = uses + 1 WHERE code = ?').run(p.code);
    credit(userId, p.amount, 'promo', `Promo code ${p.code}`);
    const achievements = [unlock(userId, 'promo')].filter(Boolean);
    return { amount: fromCents(p.amount), achievements };
  });
}
export const listPromos = () =>
  db.prepare('SELECT * FROM promo_codes ORDER BY created_at DESC').all().map((p) => ({ code: p.code, amount: fromCents(p.amount), maxUses: p.max_uses, uses: p.uses, minRank: p.min_rank, expiresAt: p.expires_at, createdAt: p.created_at }));
export function createPromo({ code, amount, maxUses, expiresHours, minRank }) {
  code = String(code ?? '').trim() || crypto.randomBytes(4).toString('hex').toUpperCase();
  if (!/^[\w-]{3,32}$/.test(code)) throw new HttpError(400, 'Code: 3-32 letters, digits, _ or -');
  const a = toCents(amount);
  if (!(a > 0)) throw new HttpError(400, 'Amount must be positive');
  const uses = Math.max(1, Math.min(1_000_000, Math.floor(Number(maxUses) || 1)));
  const rank = Math.max(0, Math.min(RANKS.length - 1, Math.floor(Number(minRank) || 0)));
  const exp = Number(expiresHours) > 0 ? Date.now() + Number(expiresHours) * 3_600_000 : 0;
  if (db.prepare('SELECT 1 FROM promo_codes WHERE code = ?').get(code)) throw new HttpError(409, 'Code already exists');
  db.prepare('INSERT INTO promo_codes(code, amount, max_uses, uses, min_rank, expires_at, created_at) VALUES(?,?,?,0,?,?,?)').run(code, a, uses, rank, exp, Date.now());
  return listPromos().find((p) => p.code.toLowerCase() === code.toLowerCase());
}
export const deletePromo = (code) => db.prepare('DELETE FROM promo_codes WHERE code = ?').run(String(code));

/* ================================================================== tips */
export function tip(fromUser, toName, amountCoins) {
  const s = getSettings();
  if (!s.tipsEnabled) throw new HttpError(403, 'Tips are switched off');
  const cents = toCents(amountCoins);
  if (!(cents >= 100)) throw new HttpError(400, 'Minimum tip is 1 coin');
  return tx(() => {
    const to = getUserByName.get(String(toName ?? '').trim());
    if (!to || to.banned) throw new HttpError(404, 'Player not found');
    if (to.id === fromUser.id) throw new HttpError(400, "You can't tip yourself");
    const r = debitStmt.run(cents, fromUser.id, cents);
    if (!r.changes) throw new HttpError(400, 'Insufficient balance');
    logTx.run(fromUser.id, 'tip_out', -cents, `Tip to ${to.username}`, Date.now());
    credit(to.id, cents, 'tip_in', `Tip from ${fromUser.username}`);
    notify(to.id, 'tip', `${fromUser.username} tipped you ${fmt(fromCents(cents))} coins`, '', null);
    const achievements = [unlock(fromUser.id, 'generous')].filter(Boolean);
    if (cents >= 10_000) setImmediate(() => systemChat(`${fromUser.username} tipped ${to.username} ${fmt(fromCents(cents))} coins.`));
    return { amount: fromCents(cents), to: to.username, balance: fromCents(getUser.get(fromUser.id).balance), achievements };
  });
}

/* ================================================================== rain */
let rain = null;
let rainSeq = 0;
let lastAutoRain = Date.now();
export const publicRain = () => (rain ? { id: rain.id, amount: fromCents(rain.amount), by: rain.by, endsAt: rain.endsAt, joined: rain.joined.size } : null);
let rainBroadcastTimer = null;
const broadcastRain = () => {
  if (rainBroadcastTimer) return;
  rainBroadcastTimer = setTimeout(() => {
    rainBroadcastTimer = null;
    broadcast('rain', publicRain());
  }, 300);
};

export function startRain({ amountCoins, by, byUserId = null, seconds = 60 }) {
  const s = getSettings();
  if (!s.rainEnabled) throw new HttpError(403, 'Rain is switched off');
  if (rain) throw new HttpError(409, 'A rain is already falling');
  const cents = toCents(amountCoins);
  if (!(cents >= 1000)) throw new HttpError(400, 'A rain needs at least 10 coins');
  if (byUserId) {
    tx(() => {
      const r = debitStmt.run(cents, byUserId, cents);
      if (!r.changes) throw new HttpError(400, 'Insufficient balance');
      logTx.run(byUserId, 'rain_out', -cents, 'Made it rain', Date.now());
      unlock(byUserId, 'rainmaker');
    });
  }
  const secs = Math.max(20, Math.min(180, Math.floor(seconds)));
  rain = { id: ++rainSeq, amount: cents, by, byUserId, endsAt: Date.now() + secs * 1000, joined: new Map() };
  const id = rain.id;
  setTimeout(() => endRain(id), secs * 1000).unref();
  broadcast('rain', publicRain());
  systemChat(`${by} started a rain of ${fmt(fromCents(cents))} coins. Catch it in the chat within ${secs}s.`);
  return publicRain();
}

export function joinRain(user) {
  if (!rain) throw new HttpError(400, 'No rain right now');
  if (rain.byUserId === user.id) throw new HttpError(400, "You can't catch your own rain");
  if (user.total_wagered < 1000) throw new HttpError(403, 'Wager at least 10 coins in total to catch rain');
  if (rain.joined.has(user.id)) return publicRain();
  rain.joined.set(user.id, user.username);
  broadcastRain();
  return publicRain();
}

function endRain(id) {
  if (!rain || rain.id !== id) return;
  const r = rain;
  rain = null;
  const n = r.joined.size;
  if (!n) {
    if (r.byUserId) tx(() => credit(r.byUserId, r.amount, 'rain_refund', 'Rain refund — nobody caught it'));
    broadcast('rain_end', { id: r.id, count: 0, each: 0, names: [] });
    return;
  }
  const each = Math.floor(r.amount / n);
  tx(() => {
    for (const [uid] of r.joined) {
      credit(uid, each, 'rain_in', `Rain from ${r.by}`);
      unlock(uid, 'rain');
      notify(uid, 'rain', `You caught ${fmt(fromCents(each))} coins of rain`, `From ${r.by}`, null);
    }
  });
  broadcast('rain_end', { id: r.id, count: n, each: fromCents(each), names: [...r.joined.values()].slice(0, 24) });
  systemChat(`Rain over — ${n} player${n > 1 ? 's' : ''} caught ${fmt(fromCents(each))} coins each.`);
}

setInterval(() => {
  const s = getSettings();
  if (!s.rainEnabled || !s.autoRain || rain) return;
  if (Date.now() - lastAutoRain < s.rainEveryMin * 60_000) return;
  if (onlineCount() < 2) return;
  lastAutoRain = Date.now();
  try {
    startRain({ amountCoins: s.rainAmount, by: 'House', seconds: 60 });
  } catch {
    /* ignore */
  }
}, 30_000).unref();

/* ================================================================== referrals */
export function ensureRefCode(userId) {
  const u = getUser.get(userId);
  if (u.ref_code) return u.ref_code;
  for (let i = 0; i < 10; i++) {
    const code = (u.username.slice(0, 6) + crypto.randomBytes(2).toString('hex')).toLowerCase();
    try {
      db.prepare('UPDATE users SET ref_code = ? WHERE id = ?').run(code, userId);
      return code;
    } catch {
      /* collision, retry */
    }
  }
  throw new HttpError(500, 'Could not create a referral code');
}

export function applyReferral(newUserId, code) {
  const s = getSettings();
  if (!s.referralsEnabled || !code) return 0;
  const ref = db.prepare('SELECT * FROM users WHERE ref_code = ? COLLATE NOCASE').get(String(code).trim());
  if (!ref || ref.id === newUserId) return 0;
  return tx(() => {
    db.prepare('UPDATE users SET referred_by = ? WHERE id = ?').run(ref.id, newUserId);
    const bonus = toCents(s.referralBonus);
    credit(newUserId, bonus, 'referral', `Welcome bonus via ${ref.username}`);
    const newbie = getUser.get(newUserId);
    notify(ref.id, 'referral', `${newbie.username} joined with your code`, 'You earn a share of every bet they place', '/rewards#referrals');
    unlock(ref.id, 'ambassador');
    return fromCents(bonus);
  });
}

export function referralSummary(userId) {
  const code = ensureRefCode(userId);
  const u = getUser.get(userId);
  const count = db.prepare('SELECT COUNT(*) AS n FROM users WHERE referred_by = ?').get(userId).n;
  return { code, count, available: Math.floor(u.ref_earned) / 100, total: fromCents(u.ref_total), bonus: getSettings().referralBonus };
}

export function claimReferral(userId) {
  return tx(() => {
    const u = getUser.get(userId);
    const cents = Math.floor(u.ref_earned);
    if (cents < 1) throw new HttpError(400, 'Nothing to claim yet');
    db.prepare('UPDATE users SET ref_earned = ref_earned - ?, ref_total = ref_total + ? WHERE id = ?').run(cents, cents, userId);
    credit(userId, cents, 'referral', 'Referral earnings');
    return fromCents(cents);
  });
}

/* ================================================================== public profiles */
export function publicProfile(username) {
  const u = getUserByName.get(String(username ?? '').trim());
  if (!u) throw new HttpError(404, 'Player not found');
  const fav = db.prepare('SELECT game, COUNT(*) AS n FROM bets WHERE user_id = ? GROUP BY game ORDER BY n DESC LIMIT 3').all(u.id);
  const ach = selAch.all(u.id).sort((a, b) => b.unlocked_at - a.unlocked_at);
  return {
    username: u.username,
    role: u.role,
    banned: !!u.banned,
    joined: u.created_at,
    bio: u.bio,
    rank: rankInfo(u.total_wagered),
    bets: u.bets_count,
    wagered: fromCents(u.total_wagered),
    bestMultiplier: u.best_multiplier,
    biggestWin: fromCents(u.biggest_win),
    bestStreak: u.best_streak,
    favorites: fav.map((f) => ({ game: f.game, name: gameName(f.game), bets: f.n })),
    achievements: ach.map((a) => ({ key: a.key, name: ACH_BY_KEY[a.key]?.name ?? a.key, tier: ACH_BY_KEY[a.key]?.tier ?? 'common', unlockedAt: a.unlocked_at })),
    achievementsTotal: ACHIEVEMENTS.length,
  };
}

/** Unlock an event achievement from outside a bet (chat etc.), in its own transaction. */
export function unlockEvent(userId, key) {
  if (achSet(userId).has(key)) return null;
  return tx(() => unlock(userId, key));
}

setInitExtra(() => ({ jackpot: jackpotAmount(), rain: publicRain() }));
