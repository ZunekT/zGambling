import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="2.5" y="8" width="10" height="10" rx="2" transform="rotate(-10 7.5 13)" /><rect x="11.5" y="5" width="10" height="10" rx="2" transform="rotate(12 16.5 10)" /><circle cx="6" cy="11" r=".9" fill="currentColor" /><circle cx="9" cy="15" r=".9" fill="currentColor" /><circle cx="16.5" cy="10" r=".9" fill="currentColor" /></svg>;
}
