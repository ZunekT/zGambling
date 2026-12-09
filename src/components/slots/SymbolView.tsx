import { memo, useId } from 'react';
import type { SlotConfig, SlotSymbol } from '@/lib/slots';
import { clean, shade, symbolColor } from '@/lib/symbols';

/**
 * Layered "minted" glyph rendered as SVG text: dark extrusion layers underneath, gradient face on top.
 * SVG (not background-clip:text) so it survives 3D transforms, blur filters and compositing.
 */
export function Minted({ text, color, size, font, className }: { text: string; color: string; size: number; font: 'glyph' | 'serif' | 'display'; className?: string }) {
  const gid = 'g' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const depth = Math.max(2, Math.round(size * 0.04));
  const dark = shade(color, 0.3);
  const box = size * 1.35;
  const family = font === 'glyph' ? '"Noto Emoji Variable", "Noto Emoji", sans-serif' : font === 'serif' ? '"Instrument Serif", serif' : '"Archivo Variable", sans-serif';
  const style: React.CSSProperties = {
    fontFamily: family,
    fontSize: size,
    fontWeight: font === 'glyph' ? 600 : font === 'display' ? 850 : 400,
    fontStyle: font === 'serif' ? 'italic' : 'normal',
    fontStretch: font === 'display' ? '62%' : undefined,
  };
  return (
    <svg className={className} width={box} height={box} viewBox={`0 0 ${box} ${box}`} overflow="visible" aria-hidden style={{ display: 'block' }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor={shade(color, 1.18)} />
          <stop offset="0.58" stopColor={color} />
          <stop offset="1" stopColor={shade(color, 0.55)} />
        </linearGradient>
      </defs>
      {Array.from({ length: depth }, (_, i) => (
        <text key={i} x="50%" y="50%" dy={depth - i} textAnchor="middle" dominantBaseline="central" fill={dark} style={style}>
          {text}
        </text>
      ))}
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill={`url(#${gid})`} style={style}>
        {text}
      </text>
    </svg>
  );
}

export const SymbolView = memo(function SymbolView({ s, size, cfg }: { s: SlotSymbol; size: number; cfg: SlotConfig }) {
  const color = symbolColor(cfg, s);
  const accent = cfg.theme.accent;
  const isSeven = clean(s.e) === '7⃣' || s.e === '7️⃣';
  if (s.mystery)
    return (
      <div className="relative grid h-full w-full select-none place-items-center">
        <div
          className="absolute inset-[9%] rounded-[6px]"
          style={{
            background: `linear-gradient(145deg, ${shade(cfg.theme.glow, 0.62)}, ${shade(cfg.theme.to, 0.5)} 60%, ${shade(cfg.theme.to, 0.3)})`,
            boxShadow: `inset 0 0 0 1.5px ${accent}, inset 0 -6px 14px rgba(0,0,0,.4), 0 0 18px ${cfg.theme.glow}55`,
          }}
        />
        <div className="absolute inset-[9%] overflow-hidden rounded-[6px]">
          <div className="absolute inset-y-0 -left-1/2 w-1/3 rotate-12 animate-shine bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </div>
        {/* positioned, so it paints above the absolutely placed tile */}
        <div className="relative">
          <Minted text="?" color={accent} size={size * 0.58} font="display" />
        </div>
        <span className="label absolute bottom-[7%] rounded-[2px] bg-[#08080acc] px-1 py-px font-bold" style={{ fontSize: Math.max(7, size * 0.085), color: accent }}>
          MYSTERY
        </span>
      </div>
    );
  return (
    <div className="relative grid h-full w-full select-none place-items-center">
      {s.wild && (
        <div className="absolute inset-[7%] rounded-[6px]" style={{ background: `radial-gradient(circle at 50% 30%, ${accent}38, transparent 70%)`, boxShadow: `inset 0 0 0 1.5px ${accent}cc` }} />
      )}
      {s.scatter && (
        <div className="absolute inset-[6%] animate-spin-slow rounded-full border border-dashed" style={{ borderColor: `${cfg.theme.glow}aa` }} />
      )}
      {s.mult && <div className="absolute inset-[12%] rounded-full" style={{ background: 'radial-gradient(circle at 38% 30%, #f5d0fe, #a21caf 58%, #2e0636)', boxShadow: '0 0 22px #e879f988' }} />}
      {s.t ? (
        <Minted text={s.t} color={color} size={size * 0.62} font="serif" />
      ) : isSeven ? (
        <Minted text="7" color="#ff4d2d" size={size * 0.68} font="display" />
      ) : (
        <Minted text={clean(s.e)} color={color} size={size * (s.mult ? 0.4 : 0.5)} font="glyph" />
      )}
      {(s.wild || s.scatter) && (
        <span
          className="label absolute bottom-[7%] rounded-[2px] px-1 py-px font-bold"
          style={{ fontSize: Math.max(7, size * 0.085), background: s.wild ? accent : '#08080acc', color: s.wild ? '#08080a' : cfg.theme.glow }}
        >
          {s.wild ? 'WILD' : 'SCATTER'}
        </span>
      )}
    </div>
  );
});
