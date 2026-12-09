import { lazy, Suspense, useEffect, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ReactLenis, useLenis } from 'lenis/react';
import { Toaster } from 'sonner';
import { TopBar } from './TopBar';
import { MenuOverlay } from './MenuOverlay';
import { Ticker } from './Ticker';
import { Cursor } from './Cursor';
import { AuthModal } from './AuthModal';
import { BigWinOverlay } from '../BigWin';
import { LevelUpLayer } from '../LevelUp';
import { RewardsLayer } from '../vip/RewardsLayer';
import { ProfileModal } from '../vip/ProfileModal';
import { ChatDrawer } from './ChatDrawer';
import { MobileNav } from './MobileNav';
import { Preloader } from './Preloader';
import { SessionStats } from '../SessionStats';
import { lenisHolder, stageClock, useScene, type WorldMode } from '@/three/state';
import { ORIGINALS } from '@/lib/games';
import { cn } from '@/lib/utils';

const Stage = lazy(() => import('@/three/Stage'));
const FxCanvas = lazy(() => import('@/three/Fx'));

export function routeInfo(pathname: string): { key: string; title: string; index: string; mode: WorldMode } {
  if (pathname === '/') return { key: '/', title: 'Lobby', index: '00', mode: 'home' };
  if (pathname === '/slots') return { key: pathname, title: 'Slots', index: 'S', mode: 'lobby' };
  if (pathname === '/games') return { key: pathname, title: 'Games', index: 'G', mode: 'lobby' };
  if (pathname.startsWith('/slots/')) {
    const name = pathname.slice(7).split('-').map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' ');
    return { key: pathname, title: name, index: 'S', mode: 'game' };
  }
  const g = ORIGINALS.find((o) => o.path === pathname);
  if (g) return { key: pathname, title: g.name, index: g.index, mode: 'game' };
  if (pathname === '/leaderboard') return { key: pathname, title: 'Ranking', index: 'R', mode: 'lobby' };
  if (pathname === '/profile') return { key: pathname, title: 'Profile', index: 'P', mode: 'quiet' };
  if (pathname === '/vip') return { key: pathname, title: 'VIP Club', index: 'V', mode: 'lobby' };
  if (pathname === '/rewards') return { key: pathname, title: 'Rewards', index: 'R+', mode: 'quiet' };
  if (pathname.startsWith('/admin')) return { key: '/admin', title: 'Admin', index: 'A', mode: 'quiet' };
  return { key: pathname, title: 'Lost', index: '404', mode: 'quiet' };
}

/** Keeps the outlet of an exiting page frozen so the old page animates out, not the new one. */
function FrozenOutlet() {
  const o = useOutlet();
  const [f] = useState(o);
  return f;
}

const SLATS = 6;
const ease = [0.76, 0, 0.24, 1] as const;

function Page({ title, index, children }: { title: string; index: string; children: React.ReactNode }) {
  const lenis = useLenis();
  useEffect(() => {
    window.scrollTo(0, 0);
    lenis?.scrollTo(0, { immediate: true, force: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <motion.div initial="cover" animate="reveal" exit="leave" className="relative">
      <div className="pt-14 md:pt-16">{children}</div>
      <div className="pointer-events-none fixed inset-0 z-[85]">
        {Array.from({ length: SLATS }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute top-0 h-full border-r border-paper/[.06] bg-ink-1"
            style={{ left: `${(i * 100) / SLATS}%`, width: `${100 / SLATS + 0.15}%`, originY: 0 }}
            variants={{
              cover: { scaleY: 1 },
              reveal: { scaleY: 0, transition: { duration: 0.7, ease, delay: 0.22 + i * 0.045 } },
              leave: { scaleY: 1, transition: { duration: 0.45, ease, delay: i * 0.035 } },
            }}
          />
        ))}
        <motion.div
          className="absolute inset-0 grid place-items-center overflow-hidden"
          variants={{ cover: { opacity: 1 }, reveal: { opacity: 0, transition: { duration: 0.2, delay: 0.2 } }, leave: { opacity: 0 } }}
        >
          <div className="text-center">
            <div className="label text-paper/40">({index}) — zGambling</div>
            <motion.div
              className="display mt-2 text-[clamp(4rem,16vw,14rem)] text-paper"
              variants={{ cover: { y: '0%', skewY: 0 }, reveal: { y: '-30%', skewY: -4, transition: { duration: 0.5, ease } } }}
            >
              {title}
            </motion.div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

/** Bridges Lenis <-> WebGL loop <-> ScrollTrigger, with a fallback RAF if WebGL is unavailable. */
function LenisBridge({ locked }: { locked: boolean }) {
  const lenis = useLenis();
  useEffect(() => {
    if (!lenis) return;
    lenisHolder.current = lenis;
    let raf = 0;
    const loop = (t: number) => {
      if (performance.now() - stageClock.last > 60) lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenisHolder.current = null;
    };
  }, [lenis]);
  useEffect(() => {
    if (!lenis) return;
    if (locked) lenis.stop();
    else lenis.start();
  }, [lenis, locked]);
  return null;
}

/** Links like /rewards#achievements scroll to their section once the page transition has settled. */
function HashScroll() {
  const lenis = useLenis();
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!hash || !lenis) return;
    let tries = 0;
    const t = setInterval(() => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el || ++tries > 20) {
        clearInterval(t);
        if (el) lenis.scrollTo(el, { offset: -96, duration: 1.2 });
      }
    }, 150);
    return () => clearInterval(t);
  }, [hash, key, lenis]);
  return null;
}

function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let done = false;
    const finish = () => !done && ((done = true), setReady(true));
    Promise.all([
      document.fonts.load('850 100px "Archivo Variable"'),
      document.fonts.load('italic 400 64px "Instrument Serif"'),
      document.fonts.load('500 12px "Martian Mono Variable"'),
    ]).then(finish, finish);
    const t = setTimeout(finish, 2500);
    return () => clearTimeout(t);
  }, []);
  return ready;
}

export function AppLayout() {
  const location = useLocation();
  const info = routeInfo(location.pathname);
  const [menu, setMenu] = useState(false);
  const fonts = useFontsReady();
  useEffect(() => {
    setMenu(false);
    const s = useScene.getState();
    s.setMode(info.mode);
    s.warp();
  }, [info.key, info.mode]);
  return (
    <ReactLenis root options={{ autoRaf: false, lerp: 0.11, wheelMultiplier: 0.95 }}>
      <LenisBridge locked={menu} />
      <HashScroll />
      {fonts && (
        <Suspense fallback={null}>
          <Stage />
        </Suspense>
      )}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(8,8,10,.75)_100%)]" />
      {/* while the menu is open the page steps back so the menu's 3D preview reads cleanly over the world */}
      <div className={cn('relative z-[2] min-h-screen pb-24 transition-opacity duration-500 lg:pb-10', menu && 'pointer-events-none opacity-0')}>
        <AnimatePresence mode="wait">
          <Page key={info.key} title={info.title} index={info.index}>
            <FrozenOutlet />
          </Page>
        </AnimatePresence>
      </div>
      <TopBar menuOpen={menu} onMenu={() => setMenu((m) => !m)} />
      <MenuOverlay open={menu} onClose={() => setMenu(false)} />
      <ChatDrawer />
      <Ticker />
      <MobileNav />
      <SessionStats />
      <Preloader ready={fonts} />
      <AuthModal />
      <BigWinOverlay />
      <LevelUpLayer />
      <RewardsLayer />
      <ProfileModal />
      {fonts && (
        <Suspense fallback={null}>
          <FxCanvas />
        </Suspense>
      )}
      <Cursor />
      <div className="grain pointer-events-none fixed inset-0 z-[250]" />
      <Toaster position="bottom-right" offset={48} mobileOffset={{ bottom: 84 }} toastOptions={{ unstyled: false, className: 'zg-toast' }} />
    </ReactLenis>
  );
}

export function PageLoader() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="label flex items-center gap-3 text-paper/40">
        <span className="h-2 w-2 animate-blink bg-acid" /> Loading
      </div>
    </div>
  );
}
