import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="9" y="3" width="6" height="9" rx="1" /><path d="M3 15h7v6H3zM14 15h7v6h-7z" /><path d="M12 12v2" /></svg>;
}
