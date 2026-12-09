import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="3" y="5" width="9" height="13" rx="1" transform="rotate(-8 7.5 11.5)" /><rect x="9" y="4" width="9" height="13" rx="1" transform="rotate(6 13.5 10.5)" /><circle cx="18" cy="18" r="3.5" /><circle cx="18" cy="18" r="1.4" /></svg>;
}
