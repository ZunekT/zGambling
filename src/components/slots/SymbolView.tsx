import { memo } from 'react';
import type { SlotSymbol } from '@/lib/slots';

export const SymbolView = memo(function SymbolView({ s, size, accent }: { s: SlotSymbol; size: number; accent: string }) {
  const base = 'relative grid h-full w-full place-items-center select-none';
  if (s.t) {
    return (
      <div className={base}>
        <span
          className="font-display font-black leading-none"
          style={{
            fontSize: size * 0.52,
            background: `linear-gradient(180deg, #fff 0%, ${s.color} 55%, ${s.color}99 100%)`,
            WebkitBackgroundClip: 'text',
            color: 'transparent',
            filter: `drop-shadow(0 3px 0 rgba(0,0,0,.55)) drop-shadow(0 0 10px ${s.color}88)`,
          }}
        >
          {s.t}
        </span>
      </div>
    );
  }
  return (
    <div className={base}>
      {s.wild && (
        <div className="absolute inset-[6%] rounded-[22%]" style={{ background: `radial-gradient(circle at 50% 35%, ${accent}66, transparent 70%)`, boxShadow: `inset 0 0 0 2px ${accent}aa, 0 0 18px ${accent}88` }} />
      )}
      {s.scatter && (
        <div className="absolute inset-[4%] animate-spin-slow rounded-full opacity-80" style={{ background: `conic-gradient(from 0deg, transparent, ${accent}88, transparent 30%, ${accent}88 50%, transparent 65%, ${accent}88 85%, transparent)` }} />
      )}
      {s.mult && <div className="absolute inset-[10%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#f0abfc,#a21caf_55%,#3b0764)] shadow-[0_0_20px_#e879f9]" />}
      <span className="relative leading-none" style={{ fontSize: size * (s.mult ? 0.5 : 0.6), filter: 'drop-shadow(0 6px 6px rgba(0,0,0,.45))' }}>
        {s.e}
      </span>
      {s.wild && (
        <span className="absolute bottom-[6%] rounded-md px-1.5 py-px font-display font-black tracking-wider text-ink-950" style={{ fontSize: Math.max(8, size * 0.12), background: `linear-gradient(180deg,#fff,${accent})` }}>
          WILD
        </span>
      )}
      {s.scatter && (
        <span className="absolute bottom-[4%] rounded-md bg-black/60 px-1.5 py-px font-display font-black tracking-wider" style={{ fontSize: Math.max(8, size * 0.11), color: accent }}>
          SCATTER
        </span>
      )}
    </div>
  );
});
