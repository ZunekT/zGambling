import { toast } from 'sonner';

const TOKEN_KEY = 'zg_token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn);

/** Called with every successful response that settled a bet (has a betId) or reports a level-up. */
let onBet: ((data: any) => void) | null = null;
export const setBetHandler = (fn: (data: any) => void) => (onBet = fn);

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; silent?: boolean } = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers: {
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* empty */
  }
  if (!res.ok) {
    const msg = data?.error || `Request failed (${res.status})`;
    if (res.status === 401 && token) onUnauthorized?.();
    if (!opts.silent) toast.error(msg);
    throw new ApiError(res.status, msg);
  }
  if (data && typeof data === 'object' && (data.betId || data.levelUp)) {
    try {
      onBet?.(data);
    } catch {
      /* never break a bet over a UI hook */
    }
  }
  return data as T;
}
