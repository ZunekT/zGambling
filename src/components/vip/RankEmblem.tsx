import { useId } from 'react';
import { motion } from 'motion/react';
import { rankFamily, rankTier } from '@/lib/vip';
import { shade } from '@/lib/symbols';
import { cn } from '@/lib/utils';

/**
 * Rank emblem drawn in SVG: shields for the metals, a hex crystal for platinum, a brilliant-cut stone for diamond
 * and a dark faceted shard for obsidian. Roman tiers show as notches or sparkles.
 */
export function RankEmblem({ rank, color, size = 40, glow, shine, className }: { rank: string; color: string; size?: number; glow?: boolean; shine?: boolean; className?: string }) {
  const id = 'r' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const fam = rankFamily(rank);
  const tier = rankTier(rank);
  const light = shade(color, 1.35);
  const dark = shade(color, 0.45);
  const deep = shade(color, 0.25);
  const stroke = { stroke: deep, strokeWidth: 1.6, strokeLinejoin: 'round' as const };
  const facet = { stroke: '#ffffff', strokeOpacity: 0.35, strokeWidth: 1, fill: 'none' };
  let body: React.ReactNode;
  if (fam === 'unranked') {
    body = (
      <>
        <circle cx="50" cy="50" r="34" fill="none" stroke={color} strokeWidth="5" strokeDasharray="6 6" />
        <circle cx="50" cy="50" r="8" fill={color} />
      </>
    );
  } else if (fam === 'bronze' || fam === 'silver' || fam === 'gold') {
    const chevrons = fam === 'bronze' ? 1 : fam === 'silver' ? 2 : 3;
    body = (
      <>
        <path d="M50 6 L87 19 V47 C87 72 69 88 50 96 C31 88 13 72 13 47 V19 Z" fill={`url(#${id}g)`} {...stroke} />
        <path d="M50 14 L79 24 V47 C79 67 65 80 50 87 C35 80 21 67 21 47 V24 Z" fill="none" stroke={light} strokeOpacity=".55" strokeWidth="1.6" />
        {Array.from({ length: chevrons }).map((_, i) => (
          <path key={i} d={`M32 ${42 + i * 12} L50 ${54 + i * 12} L68 ${42 + i * 12}`} fill="none" stroke={deep} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {fam === 'gold' && <path d="M36 30 L40 20 L45 27 L50 16 L55 27 L60 20 L64 30 Z" fill={light} stroke={deep} strokeWidth="1.4" />}
      </>
    );
  } else if (fam === 'platinum') {
    body = (
      <>
        <path d="M50 4 L90 27 V73 L50 96 L10 73 V27 Z" fill={`url(#${id}g)`} {...stroke} />
        <path d="M50 4 L50 50 M90 27 L50 50 M90 73 L50 50 M50 96 L50 50 M10 73 L50 50 M10 27 L50 50" {...facet} />
        <path d="M50 18 L76 33 V67 L50 82 L24 67 V33 Z" fill="none" stroke={light} strokeOpacity=".6" strokeWidth="1.4" />
        {Array.from({ length: tier }).map((_, i) => (
          <rect key={i} x={50 - tier * 6 + i * 12 + 1} y="58" width="10" height="5" rx="1" fill={deep} />
        ))}
      </>
    );
  } else if (fam === 'diamond') {
    body = (
      <>
        <path d="M24 22 H76 L94 42 L50 96 L6 42 Z" fill={`url(#${id}g)`} {...stroke} />
        <path d="M6 42 H94 M24 22 L36 42 L50 22 L64 42 L76 22 M36 42 L50 96 L64 42" {...facet} />
        {Array.from({ length: tier }).map((_, i) => {
          const [x, y] = [[80, 10], [92, 24], [14, 10]][i];
          return <path key={i} d={`M${x} ${y - 7} L${x + 2} ${y - 2} L${x + 7} ${y} L${x + 2} ${y + 2} L${x} ${y + 7} L${x - 2} ${y + 2} L${x - 7} ${y} L${x - 2} ${y - 2} Z`} fill={light} />;
        })}
      </>
    );
  } else {
    // obsidian: dark eight-point shard with acid edges
    const pts = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 22 : 46;
      return `${50 + Math.cos(a) * r},${50 + Math.sin(a) * r}`;
    }).join(' ');
    body = (
      <>
        <polygon points={pts} fill="#141417" stroke={color} strokeWidth="2.4" strokeLinejoin="round" />
        <polygon points={pts} fill={`url(#${id}g)`} opacity=".35" />
        <circle cx="50" cy="50" r="12" fill={color} />
        <circle cx="50" cy="50" r="5" fill="#08080a" />
      </>
    );
  }
  return (
    <span className={cn('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size, filter: glow ? `drop-shadow(0 0 ${size / 6}px ${color}99)` : undefined }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id={`${id}g`} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset="0.45" stopColor={color} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
          <clipPath id={`${id}c`}>
            <rect width="100" height="100" />
          </clipPath>
        </defs>
        {body}
        {shine && (
          <motion.rect x="-60" y="-20" width="30" height="140" fill="#ffffff" opacity=".25" transform="rotate(20 50 50)" clipPath={`url(#${id}c)`} animate={{ x: [-60, 140] }} transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }} />
        )}
      </svg>
    </span>
  );
}

export function RankChip({ rank, name, color, size = 16, className }: { rank: string; name?: string; color: string; size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)} title={name}>
      <RankEmblem rank={rank} color={color} size={size} />
      {name && <span className="label" style={{ color }}>{name}</span>}
    </span>
  );
}
