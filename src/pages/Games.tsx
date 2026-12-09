import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ORIGINALS, CATEGORY_LABEL, gameLabel, gamePath, type Category, type GameMeta } from '@/lib/games';
import { useSlots, modeLabel, type SlotConfig } from '@/lib/slots';
import { usePrefs } from '@/lib/prefs';
import { useStore } from '@/lib/store';
import { cn, spell } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { Icon, GameIcon } from '@/components/ui/Icons';
import { Segmented } from '@/components/ui/Segmented';
import { StretchText } from '@/components/home/StretchText';
import { SlotPoster } from '@/components/slots/SlotPoster';
import { Footer } from '@/components/layout/Footer';
import { ObjectView } from '@/three/ObjectView';

type Room = 'all' | Category | 'slots';
type Sort = 'index' | 'az' | 'max';
type Entry = { kind: 'original'; key: string; name: string; g: GameMeta; isNew: boolean; max: number } | { kind: 'slot'; key: string; name: string; s: SlotConfig; i: number; isNew: boolean; max: number };

const NONE: string[] = [];
const maxOf = (m: string) => (m.includes('∞') ? Infinity : Number(m.replace(/[^\d.]/g, '')) || 0);

function FavButton({ id, className }: { id: string; className?: string }) {
  const on = usePrefs((s) => s.favs.includes(id));
  const toggle = usePrefs((s) => s.toggleFav);
  return (
    <motion.button
      whileTap={{ scale: 0.8 }}
      aria-label={on ? 'Remove from favourites' : 'Add to favourites'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        sfx.click();
        toggle(id);
      }}
      className={cn('grid h-8 w-8 place-items-center rounded-[2px] bg-ink-0/70 backdrop-blur transition-colors', on ? 'text-acid' : 'text-paper/50 hover:text-paper', className)}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={String(on)} initial={{ scale: 0.4, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 22 }}>
          {on ? <Icon.starFill size={16} /> : <Icon.star size={16} />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

/** Original game tile: a line icon at rest, the live 3D object while hovered. */
function OriginalTile({ g, closed }: { g: GameMeta; closed: boolean }) {
  const [hover, setHover] = useState(false);
  const [three, setThree] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setThree(hover), hover ? 80 : 700);
    return () => clearTimeout(t);
  }, [hover]);
  return (
    <Link
      to={g.path}
      data-cursor="PLAY"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      className="group relative flex aspect-[3/4] flex-col overflow-hidden rounded-[3px] border border-paper/12 transition-colors duration-500 hover:border-acid/70"
    >
      {/* the 3D view is drawn by the shared canvas *behind* the page, so the resting background must step aside for it */}
      {three && <ObjectView kind={g.model} active={hover} bg="#0d0d10" className="absolute inset-0" distance={5.2} y={-0.25} />}
      <motion.div className="absolute inset-0 bg-ink-1" initial={false} animate={{ opacity: three ? 0 : 1 }} transition={{ duration: 0.45 }} />
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(80% 60% at 50% 42%, ${g.accent}1f, transparent 70%)` }} />
      <div className="label relative z-10 flex items-center justify-between px-3 pt-3 text-paper/45">
        <span className="rounded-[2px] bg-ink-0/70 px-1.5 py-0.5 text-paper/80">O—{g.index}</span>
        <FavButton id={g.id} />
      </div>
      <div className="relative flex-1">
        <motion.div animate={{ opacity: three ? 0 : 1, scale: hover ? 0.9 : 1 }} transition={{ duration: 0.4 }} className="absolute inset-0 grid place-items-center" style={{ color: g.accent }}>
          <GameIcon id={g.id} size={84} className="opacity-80 [stroke-width:0.9] max-sm:h-12 max-sm:w-12" />
        </motion.div>
      </div>
      <div className="relative z-10 bg-gradient-to-t from-ink-0 via-ink-0/85 to-transparent p-3 pt-8">
        <div className="label flex items-center gap-2 text-paper/45">
          <span>{CATEGORY_LABEL[g.cat]}</span>
          {g.tag && <span className={cn('rounded-[2px] px-1 font-bold text-ink-0', g.tag === 'Hot' ? 'bg-ember' : 'bg-acid')}>{g.tag}</span>}
          {closed && <span className="rounded-[2px] bg-ember/20 px-1 text-ember">closed</span>}
        </div>
        <div className="display mt-1 text-[clamp(1.9rem,2.6vw,2.6rem)] leading-[0.86] transition-[font-stretch] duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:[font-stretch:84%]">{g.name}</div>
        <p className="serif mt-1 line-clamp-2 text-[15px] leading-tight text-paper/55 max-sm:hidden">{g.tagline}</p>
        <div className="label mt-2 flex justify-between gap-2 border-t border-paper/15 pt-2 text-paper/45">
          <span className="max-sm:hidden">RTP {g.rtp ?? '99%'}</span>
          <span className="truncate">Max {g.max}</span>
        </div>
      </div>
    </Link>
  );
}

function SlotTile({ s, i, closed }: { s: SlotConfig; i: number; closed: boolean }) {
  return (
    <Link to={`/slots/${s.id}`} data-cursor="SPIN" className="group relative block">
      <div className="transition-[filter,transform] duration-500 group-hover:-translate-y-1 group-hover:brightness-110">
        <SlotPoster s={s} index={i} />
      </div>
      <div className="pointer-events-none absolute inset-0 rounded-[3px] border border-acid/0 transition-colors duration-500 group-hover:border-acid/80" />
      <div className="absolute right-3 top-11 flex flex-col items-end gap-1">
        {closed && <span className="label rounded-[2px] bg-ember/20 px-1 text-ember">closed</span>}
      </div>
      <FavButton id={`slot:${s.id}`} className="absolute bottom-[92px] right-3 opacity-0 transition-opacity group-hover:opacity-100 max-md:opacity-100" />
    </Link>
  );
}

export default function Games() {
  const slots = useSlots();
  const favs = usePrefs((s) => s.favs);
  const recent = usePrefs((s) => s.recent);
  const disabled = useStore((s) => s.config?.disabledGames ?? NONE);
  const [room, setRoom] = useState<Room>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('index');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        search.current?.focus();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const all = useMemo<Entry[]>(
    () => [
      ...ORIGINALS.map((g) => ({ kind: 'original' as const, key: g.id, name: g.name, g, isNew: g.tag === 'New', max: maxOf(g.max) })),
      ...(slots ?? []).map((s, i) => ({ kind: 'slot' as const, key: `slot:${s.id}`, name: s.name, s, i, isNew: !!s.isNew, max: s.maxWin })),
    ],
    [slots],
  );

  const counts = useMemo(() => {
    const c: Record<Room, number> = { all: all.length, cards: 0, table: 0, risk: 0, instant: 0, slots: 0 };
    for (const e of all) c[e.kind === 'slot' ? 'slots' : e.g.cat]++;
    return c;
  }, [all]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = all.filter((e) => {
      if (room !== 'all' && (e.kind === 'slot' ? room !== 'slots' : e.g.cat !== room)) return false;
      if (onlyFavs && !favs.includes(e.key)) return false;
      if (!needle) return true;
      const hay = e.kind === 'slot' ? `${e.name} ${e.s.tagline} ${modeLabel(e.s)} ${(e.s.features ?? []).join(' ')} slot` : `${e.name} ${e.g.tagline} ${e.g.desc} ${CATEGORY_LABEL[e.g.cat]}`;
      return hay.toLowerCase().includes(needle);
    });
    if (sort === 'az') out.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'max') out.sort((a, b) => b.max - a.max);
    return out;
  }, [all, room, q, sort, onlyFavs, favs]);

  const rooms: { id: Room; label: string }[] = [
    { id: 'all', label: 'Everything' },
    { id: 'cards', label: CATEGORY_LABEL.cards },
    { id: 'table', label: CATEGORY_LABEL.table },
    { id: 'risk', label: CATEGORY_LABEL.risk },
    { id: 'instant', label: CATEGORY_LABEL.instant },
    { id: 'slots', label: 'Slot machines' },
  ];
  const slotName = (id: string) => slots?.find((s) => `slot:${s.id}` === id)?.name ?? gameLabel(id);

  return (
    <div>
      <section className="mx-auto max-w-[1680px] px-4 pt-8 md:px-8">
        <div className="label flex justify-between text-paper/40">
          <span>(02) The floor</span>
          <span>
            {counts.all} games · {ORIGINALS.length} originals · {counts.slots} slots
          </span>
        </div>
        <div className="mt-6 grid items-end gap-6 lg:grid-cols-12">
          <h1 className="text-[clamp(4.5rem,14vw,13rem)] leading-[0.82] lg:col-span-8">
            <StretchText text={spell(slots ? counts.all : ORIGINALS.length + 36)} delay={0.25} />
            <span className="serif ml-[0.18em] text-[0.7em] text-acid">ways</span>
            <br />
            <StretchText text="to lose it." delay={0.5} />
          </h1>
          <p className="serif text-2xl leading-tight text-paper/70 lg:col-span-4 lg:pb-6">
            Card room, tables, cash-out ladders, instant games and {counts.slots} slot cabinets, all on one provably fair ledger. Press <kbd className="num rounded-[2px] border border-paper/20 px-1.5 text-base">/</kbd> to search.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-3 border-y border-paper/10 md:grid-cols-6">
          {rooms.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                sfx.click();
                setRoom(r.id);
              }}
              className={cn('group relative flex flex-col items-start gap-1 border-paper/10 px-3 py-4 text-left transition-colors max-md:[&:nth-child(-n+3)]:border-b md:border-r md:last:border-r-0', room === r.id ? 'text-paper' : 'text-paper/45 hover:text-paper')}
            >
              <span className="num text-[clamp(2rem,3.4vw,3.2rem)] leading-none tabular">{String(counts[r.id]).padStart(2, '0')}</span>
              <span className="label">{r.label}</span>
              {room === r.id && <motion.span layoutId="room-bar" className="absolute inset-x-0 bottom-0 h-[3px] bg-acid" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            </button>
          ))}
        </div>

        <div className="sticky top-[3.6rem] z-20 -mx-4 mt-3 flex flex-wrap items-center gap-3 bg-ink-0/80 px-4 py-3 backdrop-blur-md md:-mx-8 md:px-8">
          <div className="flex h-10 min-w-[220px] flex-1 items-center gap-2 border-b border-paper/15 focus-within:border-acid md:max-w-sm">
            <Icon.search size={16} className="text-paper/40" />
            <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${counts.all} games, features, rooms`} className="w-full bg-transparent text-sm outline-none placeholder:text-paper/30" />
            {q && (
              <button onClick={() => setQ('')} className="text-paper/40 hover:text-paper">
                <Icon.close size={14} />
              </button>
            )}
          </div>
          <button
            onClick={() => {
              sfx.click();
              setOnlyFavs((v) => !v);
            }}
            className={cn('label flex h-10 items-center gap-2 rounded-[3px] border px-3 transition-colors', onlyFavs ? 'border-acid bg-acid text-ink-0' : 'border-paper/15 text-paper/60 hover:text-paper')}
          >
            {onlyFavs ? <Icon.starFill size={14} /> : <Icon.star size={14} />} Favourites {favs.length > 0 && <span className="num">{favs.length}</span>}
          </button>
          <div className="flex-1" />
          <Segmented className="w-full sm:w-72" size="sm" value={sort} onChange={setSort} options={[{ value: 'index', label: 'House order' }, { value: 'az', label: 'A–Z' }, { value: 'max', label: 'Max win' }]} />
        </div>

        {recent.length > 0 && !q && room === 'all' && !onlyFavs && (
          <div className="mt-6">
            <div className="label mb-2 text-paper/40">Back to it</div>
            <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
              {recent.map((id, i) => (
                <motion.div key={id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                  <Link to={gamePath(id)} className="group flex h-12 shrink-0 items-center gap-3 rounded-[3px] border border-paper/12 bg-ink-1 pl-3 pr-4 transition-colors hover:border-acid">
                    <GameIcon id={id} size={20} className="text-paper/60 transition-colors group-hover:text-acid" />
                    <span className="display whitespace-nowrap text-2xl">{id.startsWith('slot:') ? slotName(id) : gameLabel(id)}</span>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </section>

      <motion.div layout className="mx-auto mt-6 grid max-w-[1680px] grid-cols-2 gap-3 px-4 sm:grid-cols-3 md:px-8 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        <AnimatePresence mode="popLayout">
          {list.map((e, i) => (
            <motion.div
              key={e.key}
              layout
              initial={{ opacity: 0, y: 40, rotateX: 25 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: Math.min(i, 12) * 0.025 }}
              style={{ transformPerspective: 900 }}
            >
              {e.kind === 'original' ? <OriginalTile g={e.g} closed={disabled.includes(e.g.id)} /> : <SlotTile s={e.s} i={e.i} closed={disabled.includes(e.key) || disabled.includes('slots')} />}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {list.length === 0 && (
        <p className="label py-24 text-center text-paper/35">{onlyFavs && favs.length === 0 ? 'No favourites yet. Tap the star on any game to keep it here.' : 'Nothing on the floor matches that.'}</p>
      )}
      <Footer />
    </div>
  );
}
