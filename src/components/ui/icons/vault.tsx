import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="12" cy="12" r="5" /><path d="M12 7v2M12 15v2M7 12h2M15 12h2" /><path d="M21 8h1M21 16h1" /></svg>;
}
