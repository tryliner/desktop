import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";

interface SidebarPrefs {
  pinnedPlaylistIds: string[];
  showCached: boolean;
  showLocal: boolean;
  pinnedOnly: boolean;
}

interface SidebarPrefsState extends SidebarPrefs {
  togglePin: (playlistId: string) => void;
  setShowCached: (show: boolean) => void;
  setShowLocal: (show: boolean) => void;
  setPinnedOnly: (pinnedOnly: boolean) => void;
}

const DEFAULTS: SidebarPrefs = {
  pinnedPlaylistIds: [],
  showCached: true,
  showLocal: true,
  pinnedOnly: false,
};

export const useSidebarPrefsStore = create<SidebarPrefsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      togglePin: (playlistId) =>
        set((state) => ({
          pinnedPlaylistIds: state.pinnedPlaylistIds.includes(playlistId)
            ? state.pinnedPlaylistIds.filter((id) => id !== playlistId)
            : [...state.pinnedPlaylistIds, playlistId],
        })),
      setShowCached: (showCached) => set({ showCached }),
      setShowLocal: (showLocal) => set({ showLocal }),
      setPinnedOnly: (pinnedOnly) => set({ pinnedOnly }),
    }),
    {
      name: "liner_sidebar_prefs_v1",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state): SidebarPrefs => ({
        pinnedPlaylistIds: state.pinnedPlaylistIds,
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
