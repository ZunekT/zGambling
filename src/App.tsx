import { lazy, useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { useStore } from './lib/store';
import { ORIGINALS } from './lib/games';
import { startLive } from './lib/live';

const Home = lazy(() => import('./pages/Home'));
const SlotsLobby = lazy(() => import('./pages/SlotsLobby'));
const SlotGame = lazy(() => import('./pages/SlotGame'));
const Games = lazy(() => import('./pages/Games'));
const Profile = lazy(() => import('./pages/Profile'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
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
      { path: '/admin/*', element: <S><Admin /></S> },
      { path: '*', element: <S><NotFound /></S> },
    ],
  },
]);

export default function App() {
  const init = useStore((s) => s.init);
  useEffect(() => {
    init();
    startLive();
  }, [init]);
  return <RouterProvider router={router} />;
}
