import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";
import {
  normalizePinnedItem,
  pinnedSidebarItemKey,
  sanitizePinnedItems,
  type PinnedSidebarInput,
  type PinnedSidebarItem,
  type PinnedSidebarKind,
} from "./pinnedSidebarItem";

export {
  pinnedSidebarItemKey,
  type PinnedSidebarInput,
  type PinnedSidebarItem,
  type PinnedSidebarKind,
};

interface SidebarPrefs {
  pinnedPlaylistIds: string[];
  pinnedItems: PinnedSidebarItem[];
  showCached: boolean;
  showLocal: boolean;
  pinnedOnly: boolean;
}

interface SidebarPrefsState extends SidebarPrefs {
  togglePin: (playlistId: string) => void;
  togglePinItem: (item: PinnedSidebarInput) => void;
  unpinItem: (key: string) => void;
  movePinnedItem: (key: string, direction: "up" | "down") => void;
  isItemPinned: (kind: PinnedSidebarKind, id: string) => boolean;
  setShowCached: (show: boolean) => void;
  setShowLocal: (show: boolean) => void;
  setPinnedOnly: (pinnedOnly: boolean) => void;
}

const DEFAULTS: SidebarPrefs = {
  pinnedPlaylistIds: [],
  pinnedItems: [],
  showCached: true,
  showLocal: true,
  pinnedOnly: false,
};

export const useSidebarPrefsStore = create<SidebarPrefsState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      togglePin: (playlistId) =>
        set((state) => ({
          pinnedPlaylistIds: state.pinnedPlaylistIds.includes(playlistId)
            ? state.pinnedPlaylistIds.filter((id) => id !== playlistId)
            : [...state.pinnedPlaylistIds, playlistId],
        })),
      togglePinItem: (input) => {
        if (!input.id) return;
        const key = pinnedSidebarItemKey(input.kind, input.id);
        set((state) => ({
          pinnedItems: state.pinnedItems.some((item) => item.key === key)
            ? state.pinnedItems.filter((item) => item.key !== key)
            : [...state.pinnedItems, normalizePinnedItem(input)],
        }));
      },
      unpinItem: (key) =>
        set((state) =>
          state.pinnedItems.some((item) => item.key === key)
            ? {
                pinnedItems: state.pinnedItems.filter(
                  (item) => item.key !== key,
                ),
              }
            : state,
        ),
      movePinnedItem: (key, direction) =>
        set((state) => {
          const index = state.pinnedItems.findIndex((item) => item.key === key);
          if (index === -1) return state;
          const target = direction === "up" ? index - 1 : index + 1;
          if (target < 0 || target >= state.pinnedItems.length) return state;
          const next = [...state.pinnedItems];
          [next[index], next[target]] = [next[target], next[index]];
          return { pinnedItems: next };
        }),
      isItemPinned: (kind, id) =>
        get().pinnedItems.some(
          (item) => item.key === pinnedSidebarItemKey(kind, id),
        ),
      setShowCached: (showCached) => set({ showCached }),
      setShowLocal: (showLocal) => set({ showLocal }),
      setPinnedOnly: (pinnedOnly) => set({ pinnedOnly }),
    }),
    {
      name: "liner_sidebar_prefs_v1",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state): SidebarPrefs => ({
        pinnedPlaylistIds: state.pinnedPlaylistIds,
        pinnedItems: state.pinnedItems,
        showCached: state.showCached,
        showLocal: state.showLocal,
        pinnedOnly: state.pinnedOnly,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SidebarPrefs>;
        return {
          ...current,
          pinnedPlaylistIds: Array.isArray(saved.pinnedPlaylistIds)
            ? saved.pinnedPlaylistIds.filter(
                (id): id is string => typeof id === "string",
              )
            : DEFAULTS.pinnedPlaylistIds,
          pinnedItems: sanitizePinnedItems(saved.pinnedItems),
          showCached:
            typeof saved.showCached === "boolean"
              ? saved.showCached
              : DEFAULTS.showCached,
          showLocal:
            typeof saved.showLocal === "boolean"
              ? saved.showLocal
              : DEFAULTS.showLocal,
          pinnedOnly:
            typeof saved.pinnedOnly === "boolean"
              ? saved.pinnedOnly
              : DEFAULTS.pinnedOnly,
        };
      },
    },
  ),
);

export function pinnedFirst<T>(
  items: T[],
  pinnedIds: string[],
  idOf: (item: T) => string,
): T[] {
  if (pinnedIds.length === 0) return items;
  const rank = new Map(pinnedIds.map((id, index) => [id, index]));
  const pinned = items
    .filter((item) => rank.has(idOf(item)))
    .sort((a, b) => rank.get(idOf(a))! - rank.get(idOf(b))!);
  const rest = items.filter((item) => !rank.has(idOf(item)));
  return [...pinned, ...rest];
}
