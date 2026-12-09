import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><path d="M4 4l10 10M14 14l2 4 2-2-4-2zM20 4L10 14M10 14l-2 4-2-2 4-2" /><path d="M6.5 9.5l-2 2M17.5 9.5l2 2" /></svg>;
}
