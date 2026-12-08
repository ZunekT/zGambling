import type { SlotConfig, SlotSymbol } from './slots';

export const clean = (e?: string) => (e ?? '').replace(/️/g, '');

/** Per-symbol colour derived from the machine's theme (keeps every machine coherent). */
export function symbolColor(cfg: SlotConfig, s: SlotSymbol) {
  if (s.t) return s.color ?? cfg.theme.accent;
  if (s.wild) return cfg.theme.accent;
  if (s.scatter) return cfg.theme.glow;
  if (s.mult) return '#f0abfc';
  const pal = [cfg.theme.accent, '#ece8df', cfg.theme.from, cfg.theme.glow, '#e6c27a', cfg.theme.accent];
  const idx = cfg.symbols.filter((x) => x.e && !x.wild && !x.scatter && !x.mult).findIndex((x) => x.id === s.id);
  return pal[(idx < 0 ? 0 : idx) % pal.length];
}

export function shade(hex: string, k: number) {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export const heroSymbol = (cfg: SlotConfig) =>
  cfg.symbols.find((s) => s.wild) ?? [...cfg.symbols].reverse().find((s) => s.e && !s.scatter && !s.mult) ?? cfg.symbols[0];
