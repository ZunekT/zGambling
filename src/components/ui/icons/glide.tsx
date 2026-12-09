import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="2" y="8" width="20" height="8" rx="1" /><path d="M7 8v8M12 8v8M17 8v8" /><path d="M12 3v3M10.5 4.5L12 6l1.5-1.5" /></svg>;
}
