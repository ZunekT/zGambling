import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="3.5" y="3.5" width="17" height="17" rx="3.5" /><path d="M8.5 8h7l-4 9" /></svg>;
}
