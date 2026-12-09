import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M9.5 9.5a2.5 2.5 0 1 1 4.3 1.7L9.5 16h5" /></svg>;
}
