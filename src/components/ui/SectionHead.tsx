import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

/** Editorial section header: index, display title, serif aside, hairline. */
export function SectionHead({ index, title, aside, meta, className }: { index: string; title: string; aside?: string; meta?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('border-t border-paper/10 pt-4', className)}>
      <div className="label mb-6 flex items-center justify-between text-paper/40">
        <span>({index})</span>
        {meta}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        {/* the heading (not the clipped span inside it) is what gets observed: a span pushed out of an overflow-hidden box never intersects */}
        <motion.h2 className="display overflow-hidden text-[clamp(3.6rem,10vw,9rem)]" initial="hidden" whileInView="shown" viewport={{ once: true, margin: '-8%' }}>
          <motion.span className="block" variants={{ hidden: { y: '105%' }, shown: { y: '0%' } }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}>
            {title}
          </motion.span>
        </motion.h2>
        {aside && (
          <motion.p className="serif max-w-sm pb-3 text-2xl leading-tight text-paper/70" initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.2 }}>
            {aside}
          </motion.p>
        )}
      </div>
    </div>
  );
}
