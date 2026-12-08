import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

export function ZMark({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <rect x="0.5" y="0.5" width="39" height="39" rx="3" fill="#d4ff3a" />
      <path d="M10 9.5h20v5.5L18.6 25.2H30v5.3H10v-5.4l11.5-10.3H10z" fill="#08080a" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link to="/" className="group flex items-center gap-2.5" data-cursor="HOME">
      <motion.span whileHover={{ rotate: -90 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} className="block">
        <ZMark />
      </motion.span>
      <span className="display-wide hidden text-[15px] leading-none sm:block">
        z<span className="text-paper/50 transition-colors group-hover:text-acid">gambling</span>
      </span>
    </Link>
  );
}
