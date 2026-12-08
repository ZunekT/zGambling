import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export type Card = { r: number; s: 's' | 'h' | 'd' | 'c' };
export const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RED = (s: string) => s === 'h' || s === 'd';

export function Suit({ s, className }: { s: Card['s']; className?: string }) {
  const d = {
    s: 'M12 2C8 7 3 9.5 3 14a4.5 4.5 0 0 0 7.6 3.3L9.5 22h5l-1.1-4.7A4.5 4.5 0 0 0 21 14c0-4.5-5-7-9-12z',
    h: 'M12 21C6 16 2.5 12.5 2.5 8.4A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 9.5 2.4C21.5 12.5 18 16 12 21z',
    d: 'M12 2l7.5 10L12 22 4.5 12z',
    c: 'M12 2.5a4.3 4.3 0 0 1 3.6 6.7 4.3 4.3 0 1 1-1.7 7l1.1 5.3h-6l1.1-5.3a4.3 4.3 0 1 1-1.7-7A4.3 4.3 0 0 1 12 2.5z',
  }[s];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={d} fill="currentColor" />
    </svg>
  );
}

const SIZES = { sm: 'w-14 h-20', md: 'w-[84px] h-[118px]', lg: 'w-[112px] h-[158px]' } as const;

/** Editorial playing card with a real 3D flip and a deal-in animation. */
export function PlayingCard({
  card, hidden, delay = 0, size = 'md', state, className, onClick, selected,
}: {
  card: Card | null;
  hidden?: boolean;
  delay?: number;
  size?: keyof typeof SIZES;
  state?: 'win' | 'lose' | 'dim';
  className?: string;
  onClick?: () => void;
  selected?: boolean;
}) {
  const faceDown = hidden || !card;
  const red = card && RED(card.s);
  const big = size === 'lg' ? 'text-[30px]' : size === 'md' ? 'text-[24px]' : 'text-[16px]';
  return (
    <motion.div
      initial={{ y: -80, x: 40, rotate: 12, opacity: 0 }}
      animate={{ y: selected ? -14 : 0, x: 0, rotate: 0, opacity: state === 'dim' ? 0.35 : 1 }}
      transition={{ type: 'spring', stiffness: 240, damping: 22, delay }}
      onClick={onClick}
      className={cn('relative shrink-0', SIZES[size], onClick && 'cursor-pointer', className)}
      style={{ perspective: 800 }}
    >
      <motion.div className="relative h-full w-full preserve-3d" initial={{ rotateY: 180 }} animate={{ rotateY: faceDown ? 180 : 0 }} transition={{ duration: 0.55, delay: delay + 0.12, ease: [0.16, 1, 0.3, 1] }}>
        <div
          className={cn(
            'absolute inset-0 rounded-[6px] bg-[#efebe2] backface-hidden shadow-[0_14px_30px_-10px_rgba(0,0,0,.8)]',
            state === 'win' && 'ring-2 ring-acid shadow-[0_0_30px_-4px_#d4ff3a]',
            state === 'lose' && 'ring-2 ring-ember',
            selected && 'ring-2 ring-acid'
          )}
        >
          {card && (
            <div className={cn('absolute inset-0 p-1.5', red ? 'text-[#c8321c]' : 'text-[#121215]')}>
              <div className="flex w-min flex-col items-center leading-none">
                <span className={cn('display', big)}>{RANK[card.r]}</span>
                <Suit s={card.s} className={size === 'sm' ? 'mt-0.5 h-3 w-3' : 'mt-1 h-4 w-4'} />
              </div>
              <Suit s={card.s} className={cn('absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-90', size === 'sm' ? 'h-6 w-6' : size === 'md' ? 'h-10 w-10' : 'h-14 w-14')} />
              <div className="absolute bottom-1.5 right-1.5 flex rotate-180 flex-col items-center leading-none">
                <span className={cn('display', big)}>{RANK[card.r]}</span>
                <Suit s={card.s} className={size === 'sm' ? 'mt-0.5 h-3 w-3' : 'mt-1 h-4 w-4'} />
              </div>
            </div>
          )}
        </div>
        <div className="absolute inset-0 overflow-hidden rounded-[6px] border border-acid/40 bg-ink-2 backface-hidden" style={{ transform: 'rotateY(180deg)' }}>
          <div className="absolute inset-[5px] rounded-[3px] border border-acid/25 bg-[repeating-linear-gradient(45deg,rgba(212,255,58,.12)_0_2px,transparent_2px_8px)]" />
          <div className="display absolute inset-0 grid place-items-center text-3xl text-acid/70">Z</div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export const cardValueLabel = (t: { total: number; soft: boolean }) => (t.soft && t.total <= 21 && t.total !== 21 ? `${t.total - 10}/${t.total}` : String(t.total));
