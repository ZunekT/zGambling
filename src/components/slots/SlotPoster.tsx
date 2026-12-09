import type { SlotConfig } from '@/lib/slots';
import { modeLabel } from '@/lib/slots';
import { clean, heroSymbol, symbolColor } from '@/lib/symbols';
import { Minted } from './SymbolView';
import { cn } from '@/lib/utils';

/** A designed cover for each machine: cropped giant glyph, halftone, index, specs. */
export function SlotPoster({ s, index, className }: { s: SlotConfig; index: number; className?: string }) {
  const hero = heroSymbol(s);
  const second = s.symbols.filter((x) => x.e && !x.wild && !x.scatter && !x.mult).slice(-1)[0];
  const t = s.theme;
  const special = s.features?.find((f) => !['Free spins', 'Pay anywhere', 'Connected clusters', 'Bonus buy'].includes(f));
  return (
    <div
      className={cn('relative aspect-[3/4] w-full overflow-hidden rounded-[3px] border border-paper/15 text-paper', className)}
      style={{ background: `linear-gradient(160deg, ${t.to} 0%, #0b0b0d 78%)` }}
    >
      <div
        className="absolute inset-0 opacity-50"
        style={{ backgroundImage: `radial-gradient(${t.accent}55 1px, transparent 1.4px)`, backgroundSize: '9px 9px', maskImage: 'linear-gradient(200deg, black 0%, transparent 60%)' }}
      />
      <div className="absolute -right-[18%] top-[6%] rotate-[-12deg]">
        <Minted text={clean(hero.e) || hero.t || 'Z'} color={symbolColor(s, hero)} size={170} font="glyph" />
      </div>
      {second && (
        <div className="absolute left-[8%] top-[40%] rotate-[10deg] opacity-80">
          <Minted text={clean(second.e)} color={symbolColor(s, second)} size={64} font="glyph" />
        </div>
      )}
      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
        <span className="label rounded-[2px] bg-ink-0/70 px-1.5 py-0.5 text-paper/80">S—{String(index + 1).padStart(2, '0')}</span>
        <span className="flex gap-1">
          {s.buyCost ? <span className="label rounded-[2px] border px-1.5 py-0.5 font-bold" style={{ borderColor: `${t.accent}99`, color: t.accent, background: '#08080ab3' }}>Buy</span> : null}
          <span className="label rounded-[2px] px-1.5 py-0.5 font-bold text-ink-0" style={{ background: t.accent }}>{s.volatility}</span>
        </span>
      </div>
      {s.isNew && (
        <div className="label absolute left-[-34px] top-[44px] w-[130px] -rotate-45 bg-acid py-0.5 text-center text-[10px] font-bold text-ink-0 shadow-[0_6px_16px_rgba(0,0,0,.5)]">New</div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-0 via-ink-0/80 to-transparent p-3 pt-16">
        <div className="label flex flex-wrap gap-x-2 text-paper/50">
          <span>{modeLabel(s)}</span>
          {special && <span style={{ color: t.accent }}>· {special}</span>}
        </div>
        <div className="display mt-1 text-[38px] leading-[0.86]">{s.name}</div>
        <div className="label mt-2 flex justify-between border-t border-paper/15 pt-2 text-paper/45">
          <span>RTP {s.rtp}%</span>
          <span>Max {s.maxWin}×</span>
        </div>
      </div>
    </div>
  );
}
