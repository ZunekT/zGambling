import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMotionValue, useSpring } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLenis } from 'lenis/react';
import { ORIGINALS, ORIGINAL_BY_ID, CATEGORY_LABEL, gameLabel, type GameMeta } from '@/lib/games';
import { useSlots } from '@/lib/slots';
import { useStore } from '@/lib/store';
import { api } from '@/lib/api';
import { fmt, fmtMult, spell } from '@/lib/utils';
import { useNow } from '@/lib/live';
import { Button } from '@/components/ui/Button';
import { SectionHead } from '@/components/ui/SectionHead';
import { Icon, GameIcon } from '@/components/ui/Icons';
import { StretchText } from '@/components/home/StretchText';
import { SlotRing } from '@/components/home/SlotRing';
import { FairDiagram } from '@/components/home/FairDiagram';
import { ClubSection } from '@/components/home/ClubSection';
import { LiveTable } from '@/components/LiveTable';
import { Footer } from '@/components/layout/Footer';
import { ObjectView } from '@/three/ObjectView';
import ScrollVelocity from '@/components/reactbits/ScrollVelocity/ScrollVelocity';
import SplitFlapText from '@/components/reactbits/SplitFlapText/SplitFlapText';

gsap.registerPlugin(ScrollTrigger);

type Board = {
  rich: { username: string; balance: number }[];
  wins: { username: string; game: string; multiplier: number; payout: number }[];
  stats: { bets: number; wagered: number; best: number; users: number };
};

function Clock() {
  const now = useNow(1000);
  const d = new Date(now);
  return <span>Floor time {d.toLocaleTimeString('en-GB', { hour12: false })}</span>;
}

/* ------------------------------------------------------------------ hero */
function Hero() {
  const user = useStore((s) => s.user);
  const slots = useSlots();
  const slotCount = slots?.length ?? 36;
  const openAuth = useStore((s) => s.openAuth);
  const nav = useNavigate();
  return (
    <section className="relative h-[calc(100svh-6.5rem)] min-h-[600px]">
      <div className="mx-auto flex h-full max-w-[1680px] flex-col justify-between px-4 pb-6 pt-5 md:px-8">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="label flex justify-between text-paper/45">
          <span>(00) House of chance — est. 2026</span>
          <Clock />
        </motion.div>

        <div>
          <div className="grid items-end gap-8 lg:grid-cols-12">
            <h1 className="lg:col-span-8">
              <span className="block text-[clamp(4.2rem,13.5vw,14.5rem)]">
                <StretchText text="Play money." delay={0.35} />
              </span>
              <span className="flex items-baseline gap-[0.12em] text-[clamp(4.2rem,13.5vw,14.5rem)]">
                <motion.span
                  className="serif pr-2 text-[0.82em] leading-none text-acid"
                  initial={{ opacity: 0, x: -40, rotate: -6 }}
                  animate={{ opacity: 1, x: 0, rotate: 0 }}
                  transition={{ delay: 0.9, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  real
                </motion.span>
                <StretchText text="Nerve." delay={0.75} />
              </span>
            </h1>
            <motion.div className="lg:col-span-4 lg:pb-8" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 1, ease: [0.16, 1, 0.3, 1] }}>
              <p className="serif text-[26px] leading-[1.15] text-paper/85 md:text-3xl">
                {spell(ORIGINALS.length + slotCount)} games on one ledger. Zero real money. Every outcome is signed <span className="text-acid">before</span> you place the bet.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button size="lg" magnetic data-cursor="ENTER" label={user ? 'Enter the floor →' : 'Claim 1,000 coins →'} onClick={() => (user ? nav('/games') : openAuth('register'))} />
                <Button size="lg" variant="line" label="How it's fair" onClick={() => document.getElementById('fair')?.scrollIntoView({ behavior: 'smooth' })} />
              </div>
            </motion.div>
          </div>
          <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1, duration: 1.4, ease: [0.76, 0, 0.24, 1] }} className="mt-8 h-px origin-left bg-paper/15" />
          <div className="label mt-3 grid grid-cols-2 gap-2 text-paper/40 md:grid-cols-4">
            <span>{String(ORIGINALS.length).padStart(2, '0')} originals</span>
            <span>{slotCount} slot machines</span>
            <span className="max-md:hidden">RTP up to 99.00%</span>
            <span className="flex items-center justify-end gap-2 max-md:hidden">
              Scroll <motion.span animate={{ y: [0, 5, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>↓</motion.span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ originals (pinned horizontal) */
const FEATURED = ['mines', 'crash', 'blackjack', 'roulette', 'tower', 'plinko', 'crossing', 'hilo', 'limbo', 'keno'];
function OriginalCard({ g }: { g: GameMeta }) {
  const [hover, setHover] = useState(false);
  return (
    <Link
      to={g.path}
      data-cursor="PLAY"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="group relative flex h-[min(68vh,600px)] w-[min(82vw,400px)] shrink-0 flex-col border border-paper/12 transition-colors duration-500 hover:border-acid/70"
    >
      <div className="label flex items-center justify-between border-b border-paper/10 bg-ink-1 px-4 py-3 text-paper/45">
        <span className="flex items-center gap-2"><span className="text-paper/80">{g.index}</span> / {ORIGINALS.length}</span>
        {g.tag && <span className="bg-paper px-1.5 py-0.5 font-bold text-ink-0">{g.tag}</span>}
        <span>max {g.max}</span>
      </div>
      <div className="relative flex-1">
        <ObjectView kind={g.model} active={hover} bg="#0d0d10" className="absolute inset-0" distance={5.4} />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(transparent_60%,rgba(13,13,16,.9))]" />
        <div className="pointer-events-none absolute left-4 top-4 h-2 w-2 bg-acid opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
      <div className="relative border-t border-paper/10 bg-ink-1 px-5 pb-5 pt-4">
        <div className="display text-[clamp(3.2rem,5vw,4.6rem)] transition-[font-stretch] duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:[font-stretch:80%]">{g.name}</div>
        <p className="serif mt-1 text-xl leading-tight text-paper/65">{g.tagline}</p>
        <div className="label mt-4 flex items-center justify-between text-paper/40">
          <span>RTP {g.rtp ?? '99.00%'}</span>
          <span className="flex items-center gap-2 text-paper transition-colors group-hover:text-acid">
            Play <Icon.arrow size={14} className="transition-transform duration-500 group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}

function Originals() {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', () => {
      const t = track.current!;
      const dist = () => t.scrollWidth - window.innerWidth + 64;
      const tween = gsap.to(t, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: { trigger: section.current, start: 'top top+=64', end: () => `+=${dist()}`, pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 },
      });
      return () => tween.kill();
    });
    return () => mm.revert();
  }, []);
  return (
    <section ref={section} className="relative overflow-hidden py-6 max-[899px]:py-16">
      <div ref={track} className="flex w-max items-stretch gap-4 px-4 max-[899px]:w-auto max-[899px]:snap-x max-[899px]:snap-mandatory max-[899px]:overflow-x-auto md:px-8">
        <div className="flex w-[min(86vw,520px)] shrink-0 flex-col justify-between border-t border-paper/10 pr-6 pt-4">
          <div className="label flex justify-between text-paper/40"><span>(01)</span><span>House edge 1.00%</span></div>
          <div>
            <h2 className="display text-[clamp(4rem,9vw,8.5rem)]">The<br />Originals</h2>
            <p className="serif mt-5 max-w-sm text-2xl leading-tight text-paper/70">
              Twenty-six games built in-house. Here are ten to start with — outcomes computed server-side, animated here.
            </p>
          </div>
          <div className="label flex items-center gap-3 text-paper/40">
            <span className="h-px w-16 bg-paper/30" /> drag your wheel
          </div>
        </div>
        {FEATURED.map((id) => ORIGINAL_BY_ID[id]).map((g) => (
          <div key={g.id} className="snap-start">
            <OriginalCard g={g} />
          </div>
        ))}
        <Link
          to="/games"
          data-cursor="ALL"
          className="group relative flex h-[min(68vh,600px)] w-[min(82vw,400px)] shrink-0 snap-start flex-col justify-between overflow-hidden border border-paper/12 bg-acid p-5 text-ink-0"
        >
          <span className="absolute inset-0 origin-bottom scale-y-0 bg-paper transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-y-100" />
          <div className="label relative flex justify-between opacity-60"><span>The whole floor</span><span>/ 50</span></div>
          <div className="relative">
            <div className="display text-[clamp(6rem,11vw,10rem)] leading-[0.8]">All<br />{ORIGINALS.length}</div>
            <p className="serif mt-3 text-2xl leading-tight opacity-75">Card room, tables, cash-out ladders and instant games — plus every slot cabinet.</p>
          </div>
          <div className="relative flex items-center justify-between">
            <span className="label font-bold">Open the catalogue</span>
            <Icon.arrow size={28} className="transition-transform duration-500 group-hover:translate-x-2" />
          </div>
        </Link>
        <div className="w-4 shrink-0" />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ card room & tables (hover-reveal index) */
function TableIndex() {
  const games = ORIGINALS.filter((g) => g.cat === 'cards' || g.cat === 'table');
  const [cur, setCur] = useState<GameMeta | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 180, damping: 22, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 180, damping: 22, mass: 0.6 });
  const fine = typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches;
  return (
    <section className="mx-auto mt-32 max-w-[1680px] px-4 md:px-8">
      <SectionHead index="02" title="Card room & tables" aside="Blackjack, baccarat, poker, roulette, sic bo. The classics, dealt by a seeded deck you can audit." />
      <ul
        className="relative mt-8 border-t border-paper/10"
        onPointerMove={(e) => {
          x.set(e.clientX);
          y.set(e.clientY);
        }}
        onPointerLeave={() => setCur(null)}
      >
        {games.map((g, i) => (
          <motion.li key={g.id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: i * 0.05, duration: 0.7, ease: [0.16, 1, 0.3, 1] }} className="border-b border-paper/10">
            <Link to={g.path} data-cursor="PLAY" onPointerEnter={() => setCur(g)} className="group relative flex items-baseline gap-4 overflow-hidden py-4 md:gap-8 md:py-5">
              <span className="absolute inset-0 origin-left scale-x-0 bg-paper transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-x-100" />
              <span className="label relative w-10 text-paper/35 transition-colors group-hover:text-ink-0">{g.index}</span>
              <span className="display relative text-[clamp(2.6rem,7vw,6.5rem)] leading-[0.9] transition-[color,font-stretch] duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:text-ink-0 group-hover:[font-stretch:100%]">{g.name}</span>
              <span className="serif relative hidden flex-1 text-2xl text-paper/50 transition-colors group-hover:text-ink-0/70 lg:block">{g.tagline}</span>
              <span className="label relative ml-auto text-right text-paper/40 transition-colors group-hover:text-ink-0">
                {CATEGORY_LABEL[g.cat]}
                <br />
                RTP {g.rtp ?? '99%'} · max {g.max}
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
      {fine && (
        <motion.div
          className="pointer-events-none fixed left-0 top-0 z-[40] h-[280px] w-[240px] -translate-x-1/2 -translate-y-1/2"
          style={{ x: sx, y: sy }}
          animate={{ opacity: cur ? 1 : 0, scale: cur ? 1 : 0.6, rotate: cur ? -4 : 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* no opaque fill here: the 3D view is painted by the shared canvas behind the page */}
          {cur && <ObjectView kind={cur.model} active bg="#0d0d10" className="absolute inset-0" distance={5.2} />}
          <div className="absolute inset-0 border border-paper/20 shadow-[0_30px_70px_-20px_rgba(0,0,0,.8)]" />
          <div className="label absolute inset-x-0 bottom-0 bg-acid py-1 text-center font-bold text-ink-0">{cur?.name}</div>
        </motion.div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ page */
export default function Home() {
  const slots = useSlots();
  useLenis(() => ScrollTrigger.update());
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 1000);
    return () => clearTimeout(t);
  }, []);
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    api<Board>('/leaderboard', { silent: true }).then(setBoard).catch(() => {});
  }, []);
  const stats = board?.stats;

  return (
    <div>
      <Hero />

      <div className="overflow-hidden border-y border-paper/10 py-5">
        <ScrollVelocity
          texts={['Play money ✳ real nerve ✳', 'Provably fair ✳ no cash out ✳']}
          velocity={45}
          className="display px-6 text-[clamp(3rem,8vw,7rem)] text-paper"
          outlineAlternate
          skewWithVelocity={6}
          numCopies={4}
        />
      </div>

      <div className="mt-24">
        <Originals />
      </div>

      <TableIndex />

      <section className="mx-auto mt-32 max-w-[1680px] px-4 md:px-8">
        <SectionHead
          index="03"
          title="Slot machines"
          aside={`${slots?.length ?? 36} cabinets with real cylindrical reels, connected clusters, walking and sticky wilds, mystery symbols, bonus buys and climbing multipliers.`}
          meta={<Link to="/slots" className="group flex items-center gap-2 text-paper/70 hover:text-acid">View all <Icon.arrowUpRight size={14} /></Link>}
        />
      </section>
      <div className="mt-6">{slots && slots.length > 0 && <SlotRing slots={slots} />}</div>

      <ClubSection index="04" />

      <section id="fair" className="mx-auto mt-32 max-w-[1680px] px-4 md:px-8">
        <SectionHead index="05" title="Signed. Sealed." aside="The server commits to a hashed seed first. You add yours. Every result is pure arithmetic you can re-run." />
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_2.2fr]">
          <div className="serif space-y-4 text-xl leading-snug text-paper/70">
            <p><span className="label mr-2 not-italic text-acid">01</span>Before you play we publish <em>sha256(serverSeed)</em>. We can't change it afterwards without you noticing.</p>
            <p><span className="label mr-2 not-italic text-acid">02</span>Each bet mixes it with your client seed and a counter (nonce) through HMAC-SHA256.</p>
            <p><span className="label mr-2 not-italic text-acid">03</span>Rotate the seed in your profile and the old one is revealed — verify any bet you made.</p>
          </div>
          <FairDiagram />
        </div>
      </section>

      <section className="mx-auto mt-32 max-w-[1680px] px-4 md:px-8">
        <SectionHead index="06" title="The board" aside="Numbers straight off the ledger. They flip as the night goes on." />
        <div className="mt-8 grid gap-px bg-paper/10 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { k: 'Players', v: String(stats?.users ?? 0) },
            { k: 'Bets settled', v: String(stats?.bets ?? 0) },
            { k: 'Coins wagered', v: fmt(stats?.wagered ?? 0, 0).replace(/,/g, ' ') },
            { k: 'Best multiplier', v: (stats?.best ?? 0).toFixed(2) },
          ].map((x) => (
            <div key={x.k} className="bg-ink-0/90 p-5">
              <div className="label mb-4 text-paper/40">{x.k}</div>
              <SplitFlapText
                text={x.v}
                loop={false}
                charset=" 0123456789.,"
                padTo={Math.max(4, x.v.length)}
                fontSize={38}
                tileColor="#141418"
                textColor="#ece8df"
                tileRadius={2}
                gap={3}
                className="zg-flap"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-32 max-w-[1680px] px-4 md:px-8">
        <SectionHead index="07" title="Live floor" aside="Every settled bet, as it happens." />
        <div className="mt-8 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <LiveTable limit={12} />
          <div className="panel overflow-hidden rounded-[4px]">
            <div className="label border-b border-paper/10 px-4 py-3 text-paper/70">Biggest hits</div>
            {(board?.wins ?? []).slice(0, 9).map((w, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: 24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} className="flex items-center gap-3 border-b border-paper/[.05] px-4 py-3">
                <span className="num w-6 text-[11px] text-paper/30">{String(i + 1).padStart(2, '0')}</span>
                <GameIcon id={w.game} size={16} className="text-paper/50" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{w.username}</div>
                  <div className="label truncate text-paper/35">{gameLabel(w.game)}</div>
                </div>
                <div className="text-right">
                  <div className="num text-sm font-semibold text-acid">+{fmt(w.payout)}</div>
                  <div className="num text-[11px] text-paper/40">{fmtMult(w.multiplier)}</div>
                </div>
              </motion.div>
            ))}
            {!board?.wins.length && <p className="label px-4 py-12 text-center text-paper/30">No hits yet. History is unwritten.</p>}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
