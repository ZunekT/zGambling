import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ReactLenis, useLenis } from 'lenis/react';
import { Toaster } from 'sonner';
import { Background } from './Background';
import { Sidebar, MobileNav } from './Sidebar';
import { Topbar } from './Topbar';
import { AuthModal } from './AuthModal';
import { BigWinOverlay } from '../BigWin';
import ClickSpark from '../reactbits/ClickSpark/ClickSpark';

function ScrollTop() {
  const { pathname } = useLocation();
  const lenis = useLenis();
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
  }, [pathname, lenis]);
  return null;
}

export function PageLoader() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <motion.div
        className="h-14 w-14 rounded-2xl bg-[linear-gradient(135deg,#ff2bd6,#8b5cf6,#22d3ee)] shadow-[0_0_40px_#ff2bd6]"
        animate={{ rotateX: [0, 180, 180, 0], rotateY: [0, 0, 180, 180] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformPerspective: 400 }}
      />
    </div>
  );
}

export function AppLayout() {
  const location = useLocation();
  return (
    <ReactLenis root options={{ lerp: 0.12, wheelMultiplier: 1, smoothWheel: true }}>
      <ClickSpark sparkColor={['#ff2bd6', '#22d3ee', '#ffd34d']} sparkCount={10} sparkRadius={26} sparkSize={9} duration={450} shape="line">
        <div className="grain flex min-h-screen">
          <Background />
          <ScrollTop />
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar />
            <main className="flex-1 px-3 pb-28 pt-5 md:px-6 lg:pb-10">
              <AnimatePresence mode="wait">
                <motion.div
                  key={location.pathname.split('/').slice(0, 3).join('/')}
                  initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -16, filter: 'blur(6px)' }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="mx-auto w-full max-w-[1400px]"
                >
                  <Suspense fallback={<PageLoader />}>
                    <Outlet />
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
          <MobileNav />
        </div>
      </ClickSpark>
      <AuthModal />
      <BigWinOverlay />
      <Toaster theme="dark" position="top-center" richColors toastOptions={{ className: '!rounded-2xl !font-sans' }} />
    </ReactLenis>
  );
}
