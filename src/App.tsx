import { lazy, useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { useStore } from './lib/store';
import { ORIGINALS } from './lib/games';
import { startLive, restartLive } from './lib/live';
import { useNotes } from './lib/notifications';
import { useRewards } from './lib/rewards';
import { tokenStore } from './lib/api';

const Home = lazy(() => import('./pages/Home'));
const SlotsLobby = lazy(() => import('./pages/SlotsLobby'));
const SlotGame = lazy(() => import('./pages/SlotGame'));
const Games = lazy(() => import('./pages/Games'));
const Profile = lazy(() => import('./pages/Profile'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Vip = lazy(() => import('./pages/Vip'));
const Rewards = lazy(() => import('./pages/Rewards'));
const Admin = lazy(() => import('./pages/admin/Admin'));
const NotFound = lazy(() => import('./pages/NotFound'));

import { Suspense } from 'react';
import { PageLoader } from './components/layout/AppLayout';
const S = ({ children }: { children: React.ReactNode }) => <Suspense fallback={<PageLoader />}>{children}</Suspense>;

/** Every original whose page file exists (src/pages/games/<page>.tsx) gets a lazy route at its path. */
const gamePages = import.meta.glob('./pages/games/*.tsx') as Record<string, () => Promise<{ default: React.ComponentType }>>;
const gameRoutes = ORIGINALS.flatMap((g) => {
  const load = gamePages[`./pages/games/${g.page}.tsx`];
  if (!load) return [];
  const Page = lazy(load);
  return [{ path: g.path, element: <S><Page /></S> }];
});

/** Invite links (?ref=CODE) are remembered until sign-up; the code leaves the address bar right away. */
(function captureReferral() {
  const url = new URL(location.href);
  const ref = url.searchParams.get('ref');
  if (!ref || !/^[\w-]{3,32}$/.test(ref)) return;
  localStorage.setItem('zg-ref', ref);
  url.searchParams.delete('ref');
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  if (!tokenStore.get()) setTimeout(() => useStore.getState().openAuth('register'), 1200);
})();

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <S><Home /></S> },
      { path: '/slots', element: <S><SlotsLobby /></S> },
      { path: '/slots/:id', element: <S><SlotGame /></S> },
      { path: '/games', element: <S><Games /></S> },
      ...gameRoutes,
      { path: '/profile', element: <S><Profile /></S> },
      { path: '/leaderboard', element: <S><Leaderboard /></S> },
      { path: '/vip', element: <S><Vip /></S> },
      { path: '/rewards', element: <S><Rewards /></S> },
      { path: '/admin/*', element: <S><Admin /></S> },
      { path: '*', element: <S><NotFound /></S> },
    ],
  },
]);

export default function App() {
  const init = useStore((s) => s.init);
  const uid = useStore((s) => s.user?.id);
  useEffect(() => {
    init();
    startLive();
  }, [init]);
  // a login/logout re-opens the live stream with the right identity and loads the personal hubs
  useEffect(() => {
    restartLive();
    if (uid) {
      useNotes.getState().load();
      useRewards.getState().load();
    } else {
      useNotes.getState().reset();
      useRewards.setState({ data: null });
    }
  }, [uid]);
  return <RouterProvider router={router} />;
}
