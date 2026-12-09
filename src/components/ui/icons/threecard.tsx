import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="2.5" y="6" width="8" height="12" rx="1" transform="rotate(-12 6.5 12)" /><rect x="8" y="5" width="8" height="12" rx="1" /><rect x="13.5" y="6" width="8" height="12" rx="1" transform="rotate(12 17.5 12)" /></svg>;
}
