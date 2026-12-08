import { create } from 'zustand';

export type WorldMode = 'home' | 'lobby' | 'game' | 'quiet';

type SceneState = {
  mode: WorldMode;
  warpAt: number;
  flashAt: number;
  flashColor: string;
  quality: 'high' | 'low';
  setMode: (m: WorldMode) => void;
  warp: () => void;
  flash: (color?: string) => void;
};

const lowEnd =
  typeof navigator !== 'undefined' &&
  ((navigator.hardwareConcurrency ?? 8) <= 4 || (typeof matchMedia !== 'undefined' && matchMedia('(max-width: 767px)').matches));

export const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const useScene = create<SceneState>((set) => ({
  mode: 'home',
  warpAt: 0,
  flashAt: 0,
  flashColor: '#d4ff3a',
  quality: lowEnd ? 'low' : 'high',
  setMode: (mode) => set({ mode }),
  warp: () => set({ warpAt: performance.now() }),
  flash: (flashColor = '#d4ff3a') => set({ flashAt: performance.now(), flashColor }),
}));

/** Mutable, allocation-free input state shared with the render loop. */
export const input = { x: 0, y: 0, nx: 0, ny: 0, down: false, scrollY: 0 };

if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointermove',
    (e) => {
      input.x = e.clientX;
      input.y = e.clientY;
      input.nx = (e.clientX / window.innerWidth) * 2 - 1;
      input.ny = -(e.clientY / window.innerHeight) * 2 + 1;
    },
    { passive: true }
  );
  window.addEventListener('pointerdown', () => (input.down = true), { passive: true });
  window.addEventListener('pointerup', () => (input.down = false), { passive: true });
  window.addEventListener('scroll', () => (input.scrollY = window.scrollY), { passive: true });
}

/** Holder for the lenis instance so the WebGL loop can drive it (keeps DOM + 3D in the same frame). */
export const lenisHolder: { current: { raf: (t: number) => void } | null } = { current: null };

/** Timestamp of the last WebGL frame (lets the DOM fall back to its own RAF if WebGL is unavailable). */
export const stageClock = { last: 0 };

/** Extra forward speed for the background world (e.g. Crash feeds its live multiplier here). */
export const worldBoost = { value: 0 };
