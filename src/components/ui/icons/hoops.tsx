import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><path d="M5 4h14v6H5z" /><ellipse cx="12" cy="11.5" rx="4" ry="1.2" /><path d="M8.5 12l1 5h5l1-5M10 14.5h4" /><circle cx="18.5" cy="19" r="2.5" /></svg>;
}
