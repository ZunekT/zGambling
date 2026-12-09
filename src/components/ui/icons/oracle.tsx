import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><path d="M2.5 12c3-4.5 6-6.5 9.5-6.5s6.5 2 9.5 6.5c-3 4.5-6 6.5-9.5 6.5S5.5 16.5 2.5 12z" /><circle cx="12" cy="12" r="3" /><path d="M12 2v1.5M5 4.5l1 1.2M19 4.5l-1 1.2" /></svg>;
}
