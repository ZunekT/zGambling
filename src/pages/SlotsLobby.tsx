import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useSlots } from '@/lib/slots';
import { SlotCard } from '@/components/GameCard';
import { Segmented } from '@/components/ui/Segmented';
import GradientText from '@/components/reactbits/GradientText/GradientText';
import BlurText from '@/components/reactbits/BlurText/BlurText';

export default function SlotsLobby() {
  const slots = useSlots();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'all' | 'lines' | 'ways' | 'cluster'>('all');
  const list = useMemo(
    () => (slots ?? []).filter((s) => (mode === 'all' || s.mode === mode) && s.name.toLowerCase().includes(q.toLowerCase())),
    [slots, q, mode]
  );
  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl p-8 ring-1 ring-white/10 md:p-12" style={{ background: 'radial-gradient(ellipse at 20% 0%, #ff2bd655, transparent 60%), radial-gradient(ellipse at 90% 100%, #22d3ee44, transparent 60%), #0a0717' }}>
        <div className="pointer-events-none absolute -right-6 -top-10 select-none text-[180px] opacity-20 blur-[1px] md:text-[240px]">🎰</div>
        <GradientText className="font-display text-5xl font-black md:text-7xl" colors={['#ffd34d', '#ff2bd6', '#22d3ee', '#ffd34d']} animationSpeed={6}>
          Slots
        </GradientText>
        <BlurText text={`${slots?.length ?? 14} hand-tuned machines. Lines, ways and tumbling pay-anywhere reels with free spins & multipliers.`} className="mt-3 max-w-xl text-white/60" delay={40} animateBy="words" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-11 flex-1 items-center gap-2 rounded-xl bg-ink-950/70 px-3 ring-1 ring-white/10 focus-within:ring-neon-violet/60 md:max-w-xs">
          <Search size={16} className="text-white/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search slots…" className="w-full bg-transparent text-sm outline-none" />
        </div>
        <Segmented className="w-full md:w-96" value={mode} onChange={setMode} options={[{ value: 'all', label: 'All' }, { value: 'lines', label: 'Lines' }, { value: 'ways', label: 'Ways' }, { value: 'cluster', label: 'Tumble' }]} />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {list.map((s, i) => (
          <SlotCard key={s.id} s={s} i={i} />
        ))}
      </div>
    </div>
  );
}
