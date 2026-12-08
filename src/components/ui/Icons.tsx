import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 20, p: P) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, ...p });

export const Icon = {
  coinflip: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="6.5" strokeDasharray="1.2 1.6" /><path d="M9.2 9h5.6l-5.6 6h5.6" /></svg>
  ),
  mines: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="11" cy="13.5" r="6.5" /><path d="M14.5 8.2l1.6-1.6M16.6 5.4c.8-.9 2-.9 2.9 0" /><path d="M19.8 3.4v1.4M21 5.2h-1.3" /><path d="M8 12a3 3 0 0 1 3-3" /></svg>
  ),
  crossing: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 3v18M21 3v18M9 3v3M9 9v3M9 15v3M15 3v3M15 9v3M15 15v3" /><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" /></svg>
  ),
  diamonds: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M6.5 4h11L21 9l-9 11L3 9z" /><path d="M3 9h18M9 4l3 5 3-5M12 9v11" /></svg>
  ),
  dice: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="3.5" y="3.5" width="17" height="17" rx="3.5" /><circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1.1" fill="currentColor" /><circle cx="15.5" cy="8.5" r="1.1" fill="currentColor" /><circle cx="8.5" cy="15.5" r="1.1" fill="currentColor" /><circle cx="12" cy="12" r="1.1" fill="currentColor" /></svg>
  ),
  limbo: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 21h18M3 21V3" /><path d="M4 19c6 0 10-3 15-13" /><path d="M15.5 5.5L19 6l.5 3.5" /></svg>
  ),
  plinko: ({ size, ...p }: P) => (
    <svg {...base(size, p)}>{[[12, 5], [9, 9], [15, 9], [6, 13], [12, 13], [18, 13], [3, 17], [9, 17], [15, 17], [21, 17]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.9" fill="currentColor" stroke="none" />)}<circle cx="13.5" cy="11" r="1.7" /><path d="M2 21h20" /></svg>
  ),
  wheel: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="12" cy="13" r="8" /><path d="M12 5v16M4 13h16M6.3 7.3l11.4 11.4M17.7 7.3L6.3 18.7" opacity=".6" /><path d="M10 2h4l-2 3z" fill="currentColor" /></svg>
  ),
  slots: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="2.5" y="5" width="19" height="14" rx="1.5" /><path d="M8.8 5v14M15.2 5v14" /><path d="M4.6 10.5h2.4l-1.6 3.5M11 10.5h2.4l-1.6 3.5M17.3 10.5h2.4l-1.6 3.5" /></svg>
  ),
  lobby: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="3.5" y="3.5" width="7" height="7" /><rect x="13.5" y="3.5" width="7" height="7" /><rect x="3.5" y="13.5" width="7" height="7" /><rect x="13.5" y="13.5" width="7" height="7" /></svg>
  ),
  ranking: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 21h18M5 21v-6h4v6M10 21V9h4v12M15 21v-9h4v9" /></svg>
  ),
  user: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="12" cy="8.5" r="4" /><path d="M4 21c1-4.5 4.2-6.5 8-6.5s7 2 8 6.5" /></svg>
  ),
  admin: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
  ),
  arrow: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
  ),
  arrowUpRight: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M7 17L17 7M9 7h8v8" /></svg>
  ),
  close: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M5 5l14 14M19 5L5 19" /></svg>
  ),
  sound: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
  ),
  mute: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M17 9l5 6M22 9l-5 6" /></svg>
  ),
  gift: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="3.5" y="9" width="17" height="11.5" /><path d="M2.5 6.5h19V9h-19zM12 6.5v14M12 6.5C10 2.5 6.5 3 7 5.2c.3 1.3 2.4 1.3 5 1.3M12 6.5c2-4 5.5-3.5 5-1.3-.3 1.3-2.4 1.3-5 1.3" /></svg>
  ),
  shield: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>
  ),
  info: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.01" /></svg>
  ),
  bolt: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
  ),
  repeat: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M17 2l3 3-3 3M3 11V9a4 4 0 0 1 4-4h13M7 22l-3-3 3-3M21 13v2a4 4 0 0 1-4 4H4" /></svg>
  ),
  spin: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4.5h-4.5" /></svg>
  ),
  search: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
  ),
  copy: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="8" y="8" width="12" height="12" /><path d="M16 8V4H4v12h4" /></svg>
  ),
  menu: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 8h18M3 16h18" /></svg>
  ),
  logout: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" /></svg>
  ),
  shuffle: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 7h3c5 0 7 10 12 10h3M18 14l3 3-3 3M3 17h3c1.7 0 3-1 4-2.4M14 9.4C15 8 16.3 7 18 7h3M18 4l3 3-3 3" /></svg>
  ),
};

export type IconName = keyof typeof Icon;
export function GameIcon({ id, size = 20, className }: { id: string; size?: number; className?: string }) {
  const key = (id.startsWith('slot:') ? 'slots' : id) as IconName;
  const C = Icon[key] ?? Icon.slots;
  return <C size={size} className={className} />;
}
