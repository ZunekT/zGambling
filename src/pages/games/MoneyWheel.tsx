import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { GameShell } from '@/components/GameShell';
import { Label } from '@/components/ui/BetInput';
import { Button } from '@/components/ui/Button';
import { BetSpot, ChipControls, ChipRack, useChipBets } from '@/components/games/Chips';
import { ResultBand, Tape } from '@/components/games/ResultBand';
import { useInstant, type Settled } from '@/components/games/kit';
import { api } from '@/lib/api';
import { fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';

type Tier = { id: string; m: number; count: number; color: string; rtp: number };
type R = Settled & { pocket: number; tier: string; lines: Record<string, number> };
const N = 54;
const SEG = 360 / N;

export default function MoneyWheel() {
  const chips = useChipBets(1);
  const g = useInstant<R>('moneywheel', 'Money Wheel', '#e6c27a');
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [layout, setLayout] = useState<string[]>([]);
  const [show, setShow] = useState(false);
  const rot = useMotionValue(0);
  const lastTick = useRef(0);
  const flap = useMotionValue(0);
  useEffect(() => {
    api('/games/moneywheel/table', { silent: true }).then((t) => { setTiers(t.tiers); setLayout(t.layout); }).catch(() => {});
  }, []);
  const tierOf = (id: string) => tiers.find((t) => t.id === id);
  const spin = () =>
    g.play({ bets: chips.bets }, async (res) => {
      setShow(false);
      const cur = rot.get();
      // pocket i is centred at angle i*SEG; the flapper sits at the top (0°), so rotate by -i*SEG plus whole turns
      const base = cur - (((cur % 360) + 360) % 360);
      const target = base - 360 * 5 - res.pocket * SEG;
      lastTick.current = Math.floor(cur / SEG);
      await animate(rot, target, {
        duration: 5.2,
        ease: [0.12, 0.6, 0.12, 1],
        onUpdate: (v) => {
          const k = Math.floor(v / SEG);
          if (k !== lastTick.current) {
            lastTick.current = k;
            sfx.tick();
            flap.set(-18);
            animate(flap, 0, { type: 'spring', stiffness: 700, damping: 14 });
          }
        },
      });
      setShow(true);
    });
  const r = g.last;
  const R0 = 230;
  return (
    <GameShell
      id="moneywheel"
      info={<p>Fifty-four pockets, six prize tiers. Put chips on any tier: if the wheel stops on that tier under the flapper, the bet pays its label (2.2× for the most common pockets up to 52.9× for the single top pocket). Every tier returns about 98%.</p>}
      controls={
        <>
          <div>
            <Label index="01">Chip</Label>
            <ChipRack chip={chips.chip} setChip={chips.setChip} disabled={g.busy} />
          </div>
          <ChipControls undo={chips.undo} clear={chips.clear} double={chips.double} total={chips.total} disabled={g.busy} />
          <Button size="xl" className="w-full" onClick={spin} loading={g.busy} disabled={!chips.total} label="Spin" data-cursor="SPIN" />
          <Tape items={g.tape} />
        </>
      }
    >
      <div className="relative flex h-full min-h-[640px] flex-col">
        <div className="relative flex flex-1 items-start justify-center overflow-hidden pt-10">
          <motion.div className="absolute left-1/2 top-3 z-10 -translate-x-1/2" style={{ rotate: flap, transformOrigin: '50% 0%' }}>
            <svg width="34" height="54" viewBox="0 0 34 54"><path d="M17 54L2 8a15 15 0 1 1 30 0z" fill="#d4ff3a" stroke="#08080a" strokeWidth="2" /></svg>
          </motion.div>
          <motion.svg width={R0 * 2 + 20} height={R0 * 2 + 20} viewBox={`${-R0 - 10} ${-R0 - 10} ${R0 * 2 + 20} ${R0 * 2 + 20}`} style={{ rotate: rot }} className="max-w-[92%] drop-shadow-[0_30px_60px_rgba(0,0,0,.7)]">
            <circle r={R0 + 8} fill="#0d0d10" stroke="#e6c27a" strokeOpacity=".5" strokeWidth="3" />
            {layout.map((id, i) => {
              const t = tierOf(id);
              const a0 = ((i - 0.5) * SEG - 90) * (Math.PI / 180);
              const a1 = ((i + 0.5) * SEG - 90) * (Math.PI / 180);
              const p = (a: number, rr: number) => `${Math.cos(a) * rr},${Math.sin(a) * rr}`;
              const win = show && r?.pocket === i;
              return (
                <g key={i}>
                  <path d={`M${p(a0, 70)} L${p(a0, R0)} A${R0},${R0} 0 0 1 ${p(a1, R0)} L${p(a1, 70)} A70,70 0 0 0 ${p(a0, 70)}`} fill={win ? '#ffffff' : t?.color ?? '#333'} fillOpacity={win ? 1 : 0.88} stroke="#08080a" strokeWidth="1.2" />
                  <text transform={`rotate(${i * SEG}) translate(0 ${-R0 + 30}) rotate(-90)`} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="800" fill="#08080a" fontFamily="Martian Mono Variable">
                    {t ? t.m : ''}
                  </text>
                </g>
              );
            })}
            <circle r="70" fill="#141417" stroke="#e6c27a" strokeOpacity=".4" />
            <text textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="900" fill="#e6c27a" fontFamily="Archivo Variable">Z</text>
          </motion.svg>
        </div>
        <div className="grid grid-cols-3 border-t border-paper/10 sm:grid-cols-6">
          {tiers.map((t) => (
            <BetSpot key={t.id} id={t.id} bets={chips.bets} place={chips.place} disabled={g.busy} win={show && r?.tier === t.id} className="h-24 border-0 border-r">
              <div className="flex h-full flex-col justify-between p-2.5">
                <span className="h-2 w-8 rounded-full" style={{ background: t.color }} />
                <div>
                  <div className="display text-3xl leading-none">{t.m}×</div>
                  <div className="label mt-1 text-paper/40">{t.count} pockets</div>
                </div>
              </div>
            </BetSpot>
          ))}
        </div>
        <ResultBand show={show && !!r} tone={r && r.payout > r.amount ? 'win' : 'lose'} title={r ? `${tierOf(r.tier)?.m ?? ''}×` : ''} sub={r ? (r.payout > 0 ? `paid ${fmt(r.payout)}` : 'no chips on that tier') : ''} onClose={() => setShow(false)} />
      </div>
    </GameShell>
  );
}
