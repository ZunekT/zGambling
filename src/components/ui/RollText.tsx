import { cn } from '@/lib/utils';

/** Letters roll up and get replaced by a copy on hover of the closest `.group`. */
export function RollText({ text, className, stagger = 16 }: { text: string; className?: string; stagger?: number }) {
  return (
    <span className={cn('relative inline-flex overflow-hidden whitespace-pre leading-[1.15]', className)} aria-label={text}>
      {[...text].map((ch, i) => (
        <span
          key={i}
          aria-hidden
          className="relative inline-block transition-transform duration-[550ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-full"
          style={{ transitionDelay: `${i * stagger}ms` }}
        >
          <span className="block">{ch === ' ' ? ' ' : ch}</span>
          <span className="absolute left-0 top-full block">{ch === ' ' ? ' ' : ch}</span>
        </span>
      ))}
    </span>
  );
}
