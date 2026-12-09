import { iconBase, type IconProps } from '../iconBase';

export default function Icon({ size, ...p }: IconProps) {
  return <svg {...iconBase(size, p)}><path d="M7 21c-1.5-3 0-6 0-8s-2-3-1-6 3-3 3 0-1.5 4 0 6 1.5 5 0 8z" /><path d="M6 8.5h3" /><circle cx="16.5" cy="16.5" r="4.5" /><circle cx="15.5" cy="15" r=".7" fill="currentColor" /><circle cx="17.5" cy="15" r=".7" fill="currentColor" /></svg>;
}
