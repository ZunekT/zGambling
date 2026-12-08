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

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/slots', element: <SlotsLobby /> },
      { path: '/slots/:id', element: <SlotGame /> },
      { path: '/coinflip', element: <Coinflip /> },
      { path: '/dice', element: <Dice /> },
      { path: '/limbo', element: <Limbo /> },
      { path: '/mines', element: <Mines /> },
      { path: '/diamonds', element: <Diamonds /> },
      { path: '/crossing', element: <Crossing /> },
      { path: '/plinko', element: <Plinko /> },
      { path: '/wheel', element: <Wheel /> },
      { path: '/profile', element: <Profile /> },
      { path: '/leaderboard', element: <Leaderboard /> },
      { path: '/admin/*', element: <Admin /> },
      { path: '*', element: <NotFound /> },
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
