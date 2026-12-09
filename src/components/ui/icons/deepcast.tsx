import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><path d="M12 2v10a4 4 0 1 1-4-4" /><path d="M8 8l-2-1" /><path d="M3 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0" /></svg>;
}
