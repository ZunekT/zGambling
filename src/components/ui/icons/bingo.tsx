import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="3" y="3" width="18" height="18" rx="1.5" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" /><circle cx="6" cy="6" r="1.4" fill="currentColor" stroke="none" /></svg>;
}
