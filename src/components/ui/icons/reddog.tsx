import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="2" y="7" width="6" height="10" rx="1" /><rect x="16" y="7" width="6" height="10" rx="1" /><rect x="9" y="5" width="6" height="10" rx="1" /><path d="M8 19h8M10 17l-2 2 2 2M14 17l2 2-2 2" /></svg>;
}
