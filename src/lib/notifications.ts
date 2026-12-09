import { create } from 'zustand';
import { api } from './api';

export type Note = { id: number; kind: string; title: string; body: string; link: string | null; time: number; read: boolean };
type S = { items: Note[]; unread: number; load: () => Promise<void>; markRead: () => Promise<void>; push: (n: Note) => void; reset: () => void };

export const useNotes = create<S>((set, get) => ({
  items: [],
  unread: 0,
  async load() {
    try {
      const r = await api<{ items: Note[]; unread: number }>('/notifications', { silent: true });
      set({ items: r.items, unread: r.unread });
    } catch {
      /* logged out */
    }
  },
  async markRead() {
    if (!get().unread) return;
    set({ unread: 0, items: get().items.map((n) => ({ ...n, read: true })) });
    await api('/notifications/read', { body: {}, silent: true }).catch(() => {});
  },
  push: (n) => set({ items: [n, ...get().items.filter((x) => x.id !== n.id)].slice(0, 40), unread: get().unread + 1 }),
  reset: () => set({ items: [], unread: 0 }),
}));
