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
const Crash = lazy(() => import('./pages/games/Crash'));
const Blackjack = lazy(() => import('./pages/games/Blackjack'));
const Roulette = lazy(() => import('./pages/games/Roulette'));
const Tower = lazy(() => import('./pages/games/Tower'));
const Hilo = lazy(() => import('./pages/games/Hilo'));
const VideoPoker = lazy(() => import('./pages/games/VideoPoker'));
const Keno = lazy(() => import('./pages/games/Keno'));
const Cases = lazy(() => import('./pages/games/Cases'));
const Pump = lazy(() => import('./pages/games/Pump'));
const Baccarat = lazy(() => import('./pages/games/Baccarat'));
const Scratch = lazy(() => import('./pages/games/Scratch'));
const Penalty = lazy(() => import('./pages/games/Penalty'));
const Darts = lazy(() => import('./pages/games/Darts'));
const SicBo = lazy(() => import('./pages/games/SicBo'));
const Cups = lazy(() => import('./pages/games/Cups'));
const Derby = lazy(() => import('./pages/games/Derby'));
const DragonTiger = lazy(() => import('./pages/games/DragonTiger'));
const Rps = lazy(() => import('./pages/games/Rps'));
const Games = lazy(() => import('./pages/Games'));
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
      { path: '/games', element: <S><Games /></S> },
      { path: '/crash', element: <S><Crash /></S> },
      { path: '/blackjack', element: <S><Blackjack /></S> },
      { path: '/roulette', element: <S><Roulette /></S> },
      { path: '/tower', element: <S><Tower /></S> },
      { path: '/hilo', element: <S><Hilo /></S> },
      { path: '/videopoker', element: <S><VideoPoker /></S> },
      { path: '/keno', element: <S><Keno /></S> },
      { path: '/cases', element: <S><Cases /></S> },
      { path: '/pump', element: <S><Pump /></S> },
      { path: '/baccarat', element: <S><Baccarat /></S> },
      { path: '/scratch', element: <S><Scratch /></S> },
      { path: '/penalty', element: <S><Penalty /></S> },
      { path: '/darts', element: <S><Darts /></S> },
      { path: '/sicbo', element: <S><SicBo /></S> },
      { path: '/cups', element: <S><Cups /></S> },
      { path: '/derby', element: <S><Derby /></S> },
      { path: '/dragontiger', element: <S><DragonTiger /></S> },
      { path: '/rps', element: <S><Rps /></S> },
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
