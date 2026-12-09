import type { JSX } from 'react';
import { iconBase, type IconProps } from './iconBase';

type P = IconProps;
const base = iconBase;

/** Game icons that live in their own files: src/components/ui/icons/<game-id>.tsx (default export). */
const extraModules = import.meta.glob('./icons/*.tsx', { eager: true }) as Record<string, { default: (p: IconProps) => JSX.Element }>;
const EXTRA_ICONS: Record<string, (p: IconProps) => JSX.Element> = Object.fromEntries(
  Object.entries(extraModules).map(([file, m]) => [file.slice('./icons/'.length, -'.tsx'.length), m.default]),
);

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
  crash: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 20c7 0 11-4 15-14" /><path d="M15.5 4.5l3.2 1.2-1 3.3" /><path d="M14 13l3 3M17 13l-3 3" /></svg>
  ),
  blackjack: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="3" y="5" width="11" height="15" rx="1.5" transform="rotate(-8 8.5 12.5)" /><rect x="9.5" y="4" width="11" height="15" rx="1.5" transform="rotate(8 15 11.5)" /><path d="M14 9.5l1.3 2.4h-2.6zM14.9 15.5h-1.8" /></svg>
  ),
  roulette: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5.5" /><circle cx="12" cy="12" r="1.4" fill="currentColor" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M12 3v3.5" transform={`rotate(${a} 12 12)`} />)}<circle cx="16" cy="8.2" r="1" fill="currentColor" stroke="none" /></svg>
  ),
  tower: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="4" y="16" width="16" height="4" /><rect x="5.5" y="11" width="13" height="4" /><rect x="7" y="6" width="10" height="4" /><path d="M12 2v3" /></svg>
  ),
  hilo: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="6" y="3.5" width="12" height="17" rx="1.5" /><path d="M12 7l2.5 3h-5zM12 17l2.5-3h-5z" /></svg>
  ),
  videopoker: ({ size, ...p }: P) => (
    <svg {...base(size, p)}>{[2, 6.5, 11, 15.5].map((x, i) => <rect key={i} x={x} y="6" width="6.5" height="10" rx="1" />)}<path d="M3 19h18" /></svg>
  ),
  keno: ({ size, ...p }: P) => (
    <svg {...base(size, p)}>{[[6, 6], [12, 6], [18, 6], [6, 12], [12, 12], [18, 12], [6, 18], [12, 18], [18, 18]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.3" fill={i % 4 === 0 ? 'currentColor' : 'none'} />)}</svg>
  ),
  cases: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 9l9-4 9 4v9l-9 4-9-4z" /><path d="M3 9l9 4 9-4M12 13v9" /></svg>
  ),
  pump: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M12 3c4 0 6.5 3 6.5 6.8S15.5 17 12 17 5.5 13.6 5.5 9.8 8 3 12 3z" /><path d="M11 17l1 2 1-2M12 19c0 1.5-1.5 2-1.5 3" /></svg>
  ),
  baccarat: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="3" y="6" width="8" height="12" rx="1" /><rect x="13" y="6" width="8" height="12" rx="1" /><path d="M7 10v4M17 10v4M15 12h4" /></svg>
  ),
  scratch: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="M6 14c2-2 3 1 5-1s3 1 5-1 2 0 2 0" /><path d="M7 9h2M11 9h2M15 9h2" /></svg>
  ),
  penalty: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 18V6h18v12" /><path d="M3 10h18M9 6v12M15 6v12" opacity=".4" /><circle cx="12" cy="20" r="2" /></svg>
  ),
  darts: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="11" cy="13" r="8" /><circle cx="11" cy="13" r="4.5" /><circle cx="11" cy="13" r="1.2" fill="currentColor" /><path d="M11 13l9-9M17 4h3v3" /></svg>
  ),
  sicbo: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="2.5" y="11" width="8" height="8" rx="1.6" /><rect x="13.5" y="11" width="8" height="8" rx="1.6" /><rect x="8" y="3" width="8" height="8" rx="1.6" /><circle cx="12" cy="7" r=".9" fill="currentColor" /><circle cx="6.5" cy="15" r=".9" fill="currentColor" /><circle cx="15.5" cy="13" r=".9" fill="currentColor" /><circle cx="19.5" cy="17" r=".9" fill="currentColor" /></svg>
  ),
  cups: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M2 18l2-9h4l2 9zM9 18l2-9h4l2 9zM16 18l2-9h3" /><circle cx="12.5" cy="20.5" r="1.3" fill="currentColor" /></svg>
  ),
  derby: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="9" y="9.5" width="6" height="5" rx="1" /><path d="M9 10.5L5.5 7M15 10.5L18.5 7M9 13.5L5.5 17M15 13.5L18.5 17" /><circle cx="5" cy="6.5" r="2" /><circle cx="19" cy="6.5" r="2" /><circle cx="5" cy="17.5" r="2" /><circle cx="19" cy="17.5" r="2" /></svg>
  ),
  dragontiger: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="2.5" y="5" width="8" height="13" rx="1" /><rect x="13.5" y="5" width="8" height="13" rx="1" /><path d="M10.5 11.5h3" /><path d="M5 9l3 2-3 2M19 9l-3 2 3 2" /></svg>
  ),
  rps: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="6" cy="16" r="3.5" /><rect x="10" y="4" width="6" height="8" rx=".5" /><path d="M17 14l4 6M21 14l-4 6" /><circle cx="17" cy="14" r="1" /><circle cx="21" cy="14" r="1" /></svg>
  ),
  chat: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></svg>
  ),
  star: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>
  ),
  starFill: ({ size, ...p }: P) => (
    <svg {...base(size, p)} fill="currentColor"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>
  ),
  send: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M4 12l16-8-6 16-2.5-6.5z" /></svg>
  ),
  grid: ({ size, ...p }: P) => (
    <svg {...base(size, p)}>{[4, 10, 16].map((x) => [4, 10, 16].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="4" height="4" />))}</svg>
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
  crown: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z" /><path d="M5 21h14" /></svg>
  ),
  trophy: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3M8 21h8M9 17h6v4H9z" /></svg>
  ),
  bell: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 21h4" /></svg>
  ),
  target: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></svg>
  ),
  rain: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M7 15a4 4 0 0 1-.6-8A6 6 0 0 1 18 8.5a3.3 3.3 0 0 1-.5 6.5z" /><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" /></svg>
  ),
  percent: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></svg>
  ),
  users: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2" /></svg>
  ),
  lock: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><rect x="4.5" y="10.5" width="15" height="10" /><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5M12 14.5v2.5" /></svg>
  ),
  clock: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></svg>
  ),
  flame: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M12 21c-4 0-7-2.7-7-6.6C5 9.6 10 7.5 9.5 3c3.3 1.6 5 4.7 4.6 7.6 1-.6 1.8-1.7 2-3 1.9 1.7 2.9 4 2.9 6.6 0 4-3 6.8-7 6.8z" /><path d="M12 21c-1.7 0-3-1.2-3-3 0-2 2-3 2.3-5 1.7 1 3.7 2.8 3.7 5 0 1.8-1.3 3-3 3z" /></svg>
  ),
  ticket: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" /><path d="M14 7v10" strokeDasharray="1.5 1.8" /></svg>
  ),
  check: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M4.5 12.5l5 5L20 7" /></svg>
  ),
  plus: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M12 4v16M4 12h16" /></svg>
  ),
  home: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3.5 11L12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5" /></svg>
  ),
  chart: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 20h18M6 16v-4M10.5 16V8M15 16v-6M19.5 16V5" /></svg>
  ),
  palette: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.5-1-2.6 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></svg>
  ),
  shuffle: ({ size, ...p }: P) => (
    <svg {...base(size, p)}><path d="M3 7h3c5 0 7 10 12 10h3M18 14l3 3-3 3M3 17h3c1.7 0 3-1 4-2.4M14 9.4C15 8 16.3 7 18 7h3M18 4l3 3-3 3" /></svg>
  ),
};

export type IconName = keyof typeof Icon;
export function GameIcon({ id, size = 20, className }: { id: string; size?: number; className?: string }) {
  const key = (id.startsWith('slot:') ? 'slots' : id) as IconName;
  const C = Icon[key] ?? EXTRA_ICONS[id] ?? Icon.slots;
  return <C size={size} className={className} />;
}
