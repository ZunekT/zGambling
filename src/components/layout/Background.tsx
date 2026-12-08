import { motion } from 'motion/react';

/** Cheap GPU-friendly ambient background: blurred blobs + grid + grain. */
export function Background() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink-950">
      <div className="absolute inset-0 bg-grid" />
      <motion.div
        className="absolute -left-40 -top-40 h-[640px] w-[640px] rounded-full bg-neon-pink/20 blur-[140px]"
        animate={{ x: [0, 120, -40, 0], y: [0, 80, 160, 0] }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-40 top-20 h-[560px] w-[560px] rounded-full bg-neon-violet/25 blur-[140px]"
        animate={{ x: [0, -140, 40, 0], y: [0, 120, -40, 0] }}
        transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-[-200px] left-1/3 h-[520px] w-[520px] rounded-full bg-neon-cyan/15 blur-[140px]"
        animate={{ x: [0, 100, -100, 0], y: [0, -80, 0, 0] }}
        transition={{ duration: 34, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,#05030b_100%)]" />
    </div>
  );
}
