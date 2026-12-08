import type { SVGProps } from 'react';

/** Shared props + defaults for the 24×24 line icons (hairline stroke, round caps). */
export type IconProps = SVGProps<SVGSVGElement> & { size?: number };
export const iconBase = (size = 20, p: Omit<IconProps, 'size'>) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  ...p,
});
