import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const LIBRARY_PLAYLIST_ORDER_STORAGE_KEY =
  "liner_library_playlist_order_v1";

interface LibraryOrderPersisted {
  playlistOrder: string[];
}

interface LibraryOrderState extends LibraryOrderPersisted {
  reorderPlaylists: (
    orderedIds: string[],
    fromId: string,
    toId: string,
  ) => void;
  resetPlaylistOrder: () => void;
}

const DEFAULTS: LibraryOrderPersisted = {
  playlistOrder: [],
};

function uniqueStrings(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

export function reorderPlaylists(
  orderedIds: string[],
  fromId: string,
  toId: string,
): string[] {
  const uniqueIds = uniqueStrings(orderedIds);
  if (fromId === toId) return uniqueIds;

  const fromIndex = uniqueIds.indexOf(fromId);
  const toIndex = uniqueIds.indexOf(toId);
  if (fromIndex === -1 || toIndex === -1) return uniqueIds;

  const next = [...uniqueIds];
  next.splice(fromIndex, 1);
  next.splice(toIndex, 0, fromId);
  return next;
}

export function applyPlaylistOrder<T>(
  items: T[],
  order: string[],
  idOf: (item: T) => string,
): T[] {
  if (order.length === 0 || items.length <= 1) return items;

  const rank = new Map<string, number>();
  for (const id of order) {
    if (!rank.has(id)) {
      rank.set(id, rank.size);
    }
  }

  const unordered: T[] = [];
  const ordered: T[] = [];
  for (const item of items) {
    if (rank.has(idOf(item))) {
      ordered.push(item);
    } else {
      unordered.push(item);
    }
  }

  if (ordered.length === 0) return items;

  ordered.sort((a, b) => rank.get(idOf(a))! - rank.get(idOf(b))!);
  return [...unordered, ...ordered];
}

export function applyOwnedPlaylistOrder<T>(
  items: T[],
  order: string[],
  isOwnedPlaylist: (item: T) => boolean,
  idOf: (item: T) => string,
): T[] {
  if (order.length === 0 || items.length <= 1) return items;

  const ownedSlots: number[] = [];
  const ownedItems: T[] = [];
  items.forEach((item, index) => {
    if (isOwnedPlaylist(item)) {
      ownedSlots.push(index);
      ownedItems.push(item);
    }
  });

  if (ownedItems.length <= 1) return items;

  const reorderedOwned = applyPlaylistOrder(ownedItems, order, idOf);
  const result = [...items];
  ownedSlots.forEach((slotIndex, i) => {
    result[slotIndex] = reorderedOwned[i]!;
  });
  return result;
}

export const useLibraryOrderStore = create<LibraryOrderState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      reorderPlaylists: (orderedIds, fromId, toId) =>
        set((state) => {
          const uniqueIds = uniqueStrings(orderedIds);
          const next = reorderPlaylists(uniqueIds, fromId, toId);
          const changed =
            next.length !== uniqueIds.length ||
            next.some((id, index) => id !== uniqueIds[index]);
          if (!changed) return state;
          return { playlistOrder: next };
        }),
      resetPlaylistOrder: () => set({ playlistOrder: [] }),
    }),
    {
      name: LIBRARY_PLAYLIST_ORDER_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): LibraryOrderPersisted => ({
        playlistOrder: state.playlistOrder,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<LibraryOrderPersisted>;
        const playlistOrder = Array.isArray(saved.playlistOrder)
          ? uniqueStrings(
              saved.playlistOrder.filter(
                (id): id is string => typeof id === "string" && id.length > 0,
              ),
            )
          : DEFAULTS.playlistOrder;
        return {
          ...current,
          playlistOrder,
        };
      },
    },
  ),
);
