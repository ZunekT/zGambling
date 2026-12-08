import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Local, per-browser preferences: favourite games and the recently played list. Ids: original game id or `slot:<id>`. */
type Prefs = {
  favs: string[];
  recent: string[];
  toggleFav: (id: string) => void;
  trackPlay: (id: string) => void;
};

export const usePrefs = create<Prefs>()(
  persist(
    (set, get) => ({
      favs: [],
      recent: [],
      toggleFav: (id) => set({ favs: get().favs.includes(id) ? get().favs.filter((x) => x !== id) : [id, ...get().favs] }),
      trackPlay: (id) => {
        if (get().recent[0] === id) return;
        set({ recent: [id, ...get().recent.filter((x) => x !== id)].slice(0, 12) });
      },
    }),
    { name: 'zg_prefs' },
  ),
);
