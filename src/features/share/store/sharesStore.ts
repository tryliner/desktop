import { create } from "zustand";
import { api } from "@/shared/api";
import type { Share } from "@/shared/contracts";

interface SharesState {
  items: Share[];
  load: () => Promise<void>;
  receive: (share: Share) => void;
  close: (id: string) => Promise<void>;
  reset: () => void;
}

const closed = new Set<string>();
const keyOf = (share: Share) => `${share.id}:${share.createdAt}`;

export const useSharesStore = create<SharesState>()((set, get) => ({
  items: [],

  load: async () => {
    try {
      const { items } = await api.listShares();
      set({ items: items.filter((item) => !closed.has(keyOf(item))) });
    } catch {
      return;
    }
  },

  receive: (share) => {
    set((state) => ({
      items: [share, ...state.items.filter((item) => item.id !== share.id)],
    }));
  },

  close: async (id) => {
    const share = get().items.find((item) => item.id === id);
    if (!share) return;
    closed.add(keyOf(share));
    set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
    try {
      await api.dismissShare(id);
    } catch {
      return;
    }
  },

  reset: () => {
    closed.clear();
    set({ items: [] });
  },
}));
