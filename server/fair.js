import crypto from 'node:crypto';

export const newSeed = () => crypto.randomBytes(32).toString('hex');
export const newClientSeed = () => crypto.randomBytes(8).toString('hex');
export const hashSeed = (seed) => crypto.createHash('sha256').update(seed).digest('hex');

/**
 * Provably fair RNG: HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${round}`),
 * every 4 bytes -> one float in [0, 1).
 */
export function createRng(serverSeed, clientSeed, nonce) {
  let round = 0;
  let buf = Buffer.alloc(0);
  let pos = 0;
  const refill = () => {
    buf = crypto.createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${round++}`).digest();
    pos = 0;
  };
  const next = () => {
    if (pos + 4 > buf.length) refill();
    const f = buf[pos] / 256 + buf[pos + 1] / 256 ** 2 + buf[pos + 2] / 256 ** 3 + buf[pos + 3] / 256 ** 4;
    pos += 4;
    return f;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    pickWeighted(items, weightKey = 'w') {
      let total = 0;
      for (const it of items) total += it[weightKey];
      let r = next() * total;
      for (const it of items) {
        r -= it[weightKey];
        if (r < 0) return it;
      }
      return items[items.length - 1];
    },
    /** Fisher-Yates shuffle of [0..n-1] */
    shuffle(n) {
      const a = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
}
