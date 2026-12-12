import { create } from "zustand";
import {
  api,
  getAuthSession,
  type HiddenItem,
  type HiddenKind,
} from "@/shared/api";

interface HiddenState {
  userId: string | null;
  items: HiddenItem[];
  sync: (userId: string | null) => Promise<void>;
  hide: (
    kind: HiddenKind,
    track: {
      id: string;
      title: string;
      artist: string;
      durationMs?: number;
      coverUrl?: string;
    },
  ) => Promise<HiddenItem>;
  restore: (id: string) => Promise<void>;
}

const VERSION_TAGS =
  /(?<![\p{L}\p{N}])(slowed|sped up|speed up|reverb|remix|edit|version|extended|instrumental|acoustic|live|remaster(ed)?|prod\.?|feat\.?|ft\.?)(?![\p{L}\p{N}]).*$/u;

export function firstArtist(artists: string): string {
  return artists.split(", ")[0]?.trim() ?? "";
}

function artistKey(name: string): string {
  return name.toLowerCase().replace(/#\d+/gu, " ").replace(/\s+/gu, " ").trim();
}

function creditedInTitle(title: string): string[] {
  const parts = title.split(/\s[-–—]\s/u);
  return parts.length > 1
    ? parts[0]!.split(/,|&|\+|\sx\s|\sand\s|\sfeat\.?\s|\sft\.?\s/iu)
    : [];
}

function songKey(title: string, artist: string): string | null {
  const cleaned = title
    .toLowerCase()
    .replace(/[([{].*?[)\]}]/gu, " ")
    .replace(VERSION_TAGS, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  if (!cleaned) return null;
  return `${artist
    .toLowerCase()
    .split(/[,&]| x | feat/u)[0]!
    .trim()}|${cleaned}`;
}

function initialUserId(): string | null {
  try {
    return getAuthSession()?.user?.id ?? null;
  } catch {
    return null;
  }
}

const bootUserId = initialUserId();

export const useHiddenStore = create<HiddenState>((set, get) => ({
  userId: bootUserId,
  items: [],
  sync: async (userId) => {
    if (!userId) {
      set({ userId: null, items: [] });
      return;
    }
    if (get().userId !== userId) set({ userId, items: [] });
    const items = await api.listHidden();
    if (get().userId === userId) set({ items });
  },
  hide: async (kind, track) => {
    const item = await api.hideFromRecommendations(kind, track);
    set((state) => ({
      items: [item, ...state.items.filter((other) => other.id !== item.id)],
    }));
    return item;
  },
  restore: async (id) => {
    const before = get().items;
    set({ items: before.filter((item) => item.id !== id) });
    try {
      await api.unhideFromRecommendations(id);
    } catch (error) {
      set({ items: before });
      throw error;
    }
  },
}));

if (bootUserId) {
  void useHiddenStore
    .getState()
    .sync(bootUserId)
    .catch(() => undefined);
}

export function isHiddenTrack(
  track: { id: string; title: string; artists: string },
  items: HiddenItem[] = useHiddenStore.getState().items,
): boolean {
  if (items.length === 0) return false;
  const artist = firstArtist(track.artists);
  const song = songKey(track.title, artist);
  const names = [
    ...track.artists.split(", "),
    ...creditedInTitle(track.title),
  ].map(artistKey);
  return items.some((item) => {
    const hiddenArtist = item.track.artists[0]?.name ?? "";
    if (item.kind === "artist") return names.includes(artistKey(hiddenArtist));
    if (item.track.id === track.id) return true;
    return song !== null && songKey(item.track.title, hiddenArtist) === song;
  });
}
