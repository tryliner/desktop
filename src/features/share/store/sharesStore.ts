import { create } from "zustand";
import { api } from "@/shared/api";
import type { Share } from "@/shared/contracts";

interface SharesState {
  items: Share[];
  freshId: string | null;
  tucked: ReadonlySet<string>;
  load: () => Promise<void>;
  receive: (share: Share) => void;
  close: (id: string) => Promise<void>;
  closeAll: () => void;
  tuckAll: () => void;
  reset: () => void;
}

const closed = new Set<string>();
const keyOf = (share: Share) => `${share.id}:${share.createdAt}`;

export const useSharesStore = create<SharesState>()((set, get) => ({
  items: [],
  freshId: null,
  tucked: new Set(),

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
      freshId: share.id,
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

  closeAll: () => {
    for (const { id } of selectWaitingShares(get())) void get().close(id);
  },

  tuckAll: () => set((state) => ({ tucked: new Set(state.items.map(keyOf)) })),

  reset: () => {
    closed.clear();
    set({ items: [], freshId: null, tucked: new Set() });
  },
}));

export function selectWaitingShares({
  items,
  tucked,
}: Pick<SharesState, "items" | "tucked">): Share[] {
  return items.filter((item) => !tucked.has(keyOf(item)));
}
