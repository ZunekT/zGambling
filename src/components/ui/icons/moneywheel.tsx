import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><circle cx="12" cy="13" r="8.5" /><circle cx="12" cy="13" r="2" /><path d="M12 4.5v3" transform="rotate(0 12 13)" /><path d="M12 4.5v3" transform="rotate(45 12 13)" /><path d="M12 4.5v3" transform="rotate(90 12 13)" /><path d="M12 4.5v3" transform="rotate(135 12 13)" /><path d="M12 4.5v3" transform="rotate(180 12 13)" /><path d="M12 4.5v3" transform="rotate(225 12 13)" /><path d="M12 4.5v3" transform="rotate(270 12 13)" /><path d="M12 4.5v3" transform="rotate(315 12 13)" /><path d="M10 2h4l-2 3z" fill="currentColor" /></svg>;
}
