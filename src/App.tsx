import { lazy, useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { useStore } from './lib/store';
import { startLive } from './lib/live';

const Home = lazy(() => import('./pages/Home'));
const SlotsLobby = lazy(() => import('./pages/SlotsLobby'));
const SlotGame = lazy(() => import('./pages/SlotGame'));
const Coinflip = lazy(() => import('./pages/games/Coinflip'));
const Dice = lazy(() => import('./pages/games/Dice'));
const Limbo = lazy(() => import('./pages/games/Limbo'));
const Mines = lazy(() => import('./pages/games/Mines'));
const Diamonds = lazy(() => import('./pages/games/Diamonds'));
const Crossing = lazy(() => import('./pages/games/Crossing'));
const Plinko = lazy(() => import('./pages/games/Plinko'));
const Wheel = lazy(() => import('./pages/games/Wheel'));
const Profile = lazy(() => import('./pages/Profile'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Admin = lazy(() => import('./pages/admin/Admin'));
const NotFound = lazy(() => import('./pages/NotFound'));

import { Suspense } from 'react';
import { PageLoader } from './components/layout/AppLayout';
const S = ({ children }: { children: React.ReactNode }) => <Suspense fallback={<PageLoader />}>{children}</Suspense>;

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <S><Home /></S> },
      { path: '/slots', element: <S><SlotsLobby /></S> },
      { path: '/slots/:id', element: <S><SlotGame /></S> },
      { path: '/coinflip', element: <S><Coinflip /></S> },
      { path: '/dice', element: <S><Dice /></S> },
      { path: '/limbo', element: <S><Limbo /></S> },
      { path: '/mines', element: <S><Mines /></S> },
      { path: '/diamonds', element: <S><Diamonds /></S> },
      { path: '/crossing', element: <S><Crossing /></S> },
      { path: '/plinko', element: <S><Plinko /></S> },
      { path: '/wheel', element: <S><Wheel /></S> },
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
