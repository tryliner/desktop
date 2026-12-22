import { create } from "zustand";
import {
  isLocalTrackId,
  localFileId,
  mixedLocalItemToTrack,
  type MixedPlaylistImportResult,
  type MixedPlaylistLocalEntryInput,
  type MixedPlaylistOverlayView,
} from "@/shared/media/local";
import type { Track } from "@/shared/types";

export const LOCAL_PLAYLIST_ITEM_PREFIX = "local-item:";

export function isLocalPlaylistItemId(
  itemId: string | null | undefined,
): boolean {
  return (
    typeof itemId === "string" && itemId.startsWith(LOCAL_PLAYLIST_ITEM_PREFIX)
  );
}

export function orderKeyForTrack(track: Track): string {
  if (isLocalTrackId(track.id) || isLocalPlaylistItemId(track.playlistItemId)) {
    const id = track.localItemId ?? track.playlistItemId ?? track.id;
    return `local:${id}`;
  }
  return track.playlistItemId
    ? `online:${track.playlistItemId}`
    : `online-track:${track.id}`;
}

export function buildPlaylistOrderKeys(tracks: readonly Track[]): string[] {
  return tracks.map(orderKeyForTrack);
}

export function trackToMixedLocalInput(
  track: Track,
): MixedPlaylistLocalEntryInput {
  return {
    trackId: track.id,
    ...(track.localFilePath ? { filePath: track.localFilePath } : {}),
    title: track.title,
    artist: track.artists,
    ...(track.album?.title ? { album: track.album.title } : {}),
    durationMs: track.durationMs || 0,
    ...(track.localFileName ? { fileName: track.localFileName } : {}),
    ...(track.localMimeType ? { mimeType: track.localMimeType } : {}),
    ...(track.localCoverFile ? { coverFile: track.localCoverFile } : {}),
  };
}

export function mergePlaylistTracks(
  serverTracks: readonly Track[],
  overlay: MixedPlaylistOverlayView | null | undefined,
): Track[] {
  if (!overlay || overlay.localItems.length === 0) {
    return [...serverTracks];
  }

  const onlineByItemKey = new Map<string, Track>();
  const onlineByTrackKey = new Map<string, Track[]>();
  for (const track of serverTracks) {
    if (track.playlistItemId) {
      onlineByItemKey.set(`online:${track.playlistItemId}`, track);
    }
    const list = onlineByTrackKey.get(`online-track:${track.id}`) ?? [];
    list.push(track);
    onlineByTrackKey.set(`online-track:${track.id}`, list);
  }

  const localByKey = new Map<string, Track>();
  for (const item of overlay.localItems) {
    localByKey.set(`local:${item.itemId}`, mixedLocalItemToTrack(item));
  }

  const hasExplicitOnlineOrder = overlay.order.some(
    (key) => key.startsWith("online:") || key.startsWith("online-track:"),
  );
  if (!hasExplicitOnlineOrder) {
    // Newly imported local tracks append naturally after existing online tracks until reordered
    const orderedLocals: Track[] = [];
    const usedLocal = new Set<string>();
    for (const key of overlay.order) {
      const localTrack = localByKey.get(key);
      if (localTrack && !usedLocal.has(key)) {
        usedLocal.add(key);
        orderedLocals.push(localTrack);
      }
    }
    for (const [key, localTrack] of localByKey) {
      if (!usedLocal.has(key)) {
        usedLocal.add(key);
        orderedLocals.push(localTrack);
      }
    }
    return [...serverTracks, ...orderedLocals];
  }

  const merged: Track[] = [];
  const usedOnline = new Set<Track>();
  const usedLocal = new Set<string>();

  for (const key of overlay.order) {
    if (key.startsWith("local:")) {
      const localTrack = localByKey.get(key);
      if (localTrack && !usedLocal.has(key)) {
        usedLocal.add(key);
        merged.push(localTrack);
      }
      continue;
    }

    const byItem = onlineByItemKey.get(key);
    if (byItem && !usedOnline.has(byItem)) {
      usedOnline.add(byItem);
      merged.push(byItem);
      continue;
    }

    const byTrackList = onlineByTrackKey.get(key);
    const nextMatch = byTrackList?.find(
      (candidate) => !usedOnline.has(candidate),
    );
    if (nextMatch) {
      usedOnline.add(nextMatch);
      merged.push(nextMatch);
    }
  }

  // Append any newly added server items not yet present in overlay.order
  for (const track of serverTracks) {
    if (!usedOnline.has(track)) {
      usedOnline.add(track);
      merged.push(track);
    }
  }

  // Append any local items missing from overlay.order
  for (const [key, localTrack] of localByKey) {
    if (!usedLocal.has(key)) {
      usedLocal.add(key);
      merged.push(localTrack);
    }
  }

  return merged;
}

export function extractMergedCovers(
  mergedTracks: readonly Track[],
  fallbackCovers: readonly string[] = [],
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const push = (url?: string) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    result.push(url);
  };
  for (const track of mergedTracks) {
    push(track.coverUrl);
    if (result.length >= 4) return result;
  }
  for (const url of fallbackCovers) {
    push(url);
    if (result.length >= 4) return result;
  }
  return result;
}

const FALLBACK_STORAGE_KEY = "liner_mixed_playlists_fallback_v1";

function readFallbackOverlays(): Record<string, MixedPlaylistOverlayView> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, MixedPlaylistOverlayView>)
      : {};
  } catch {
    return {};
  }
}

function writeFallbackOverlays(
  overlays: Record<string, MixedPlaylistOverlayView>,
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(overlays));
  } catch {}
}

type LoadState = "idle" | "loading" | "ready";

interface MixedPlaylistsState {
  overlays: Record<string, MixedPlaylistOverlayView>;
  loadState: LoadState;
  importingPlaylistId: string | null;
  load: (force?: boolean) => Promise<void>;
  refreshPlaylist: (playlistId: string) => Promise<void>;
  importPaths: (
    playlistId: string,
    paths: string[],
    options?: { skipDuplicates?: boolean },
  ) => Promise<MixedPlaylistImportResult | null>;
  pickFiles: (
    playlistId: string,
    options?: { skipDuplicates?: boolean },
  ) => Promise<MixedPlaylistImportResult | null>;
  addEntries: (
    playlistId: string,
    entries: MixedPlaylistLocalEntryInput[],
    options?: { skipDuplicates?: boolean },
  ) => Promise<MixedPlaylistImportResult | null>;
  removeItems: (playlistId: string, itemIds: string[]) => Promise<void>;
  setOrder: (playlistId: string, order: string[]) => Promise<void>;
  relinkPick: (
    playlistId: string,
    itemId: string,
    titleHint?: string,
  ) => Promise<MixedPlaylistOverlayView | null>;
  relinkFile: (
    playlistId: string,
    itemId: string,
    filePath: string,
  ) => Promise<MixedPlaylistOverlayView | null>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  markTrackMissing: (trackId: string, missing: boolean) => void;
}

export const useMixedPlaylistsStore = create<MixedPlaylistsState>(
  (set, get) => {
    const applyOverlay = (
      playlistId: string,
      overlay: MixedPlaylistOverlayView | null,
    ) => {
      set((state) => {
        const next = { ...state.overlays };
        if (!overlay || overlay.localItems.length === 0) {
          delete next[playlistId];
        } else {
          next[playlistId] = overlay;
        }
        if (
          typeof window !== "undefined" &&
          !window.linerElectron?.mixedPlaylistsList
        ) {
          writeFallbackOverlays(next);
        }
        return { overlays: next };
      });
    };

    return {
      overlays: {},
      loadState: "idle",
      importingPlaylistId: null,

      load: async (force = false) => {
        if (!force && get().loadState !== "idle") return;
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        set({ loadState: "loading" });
        try {
          if (bridge?.mixedPlaylistsList) {
            const overlays = await bridge.mixedPlaylistsList();
            set({ overlays: overlays ?? {}, loadState: "ready" });
          } else {
            set({ overlays: readFallbackOverlays(), loadState: "ready" });
          }
        } catch {
          set({ loadState: "ready" });
        }
      },

      refreshPlaylist: async (playlistId) => {
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (!bridge?.mixedPlaylistsGet) return;
        try {
          const overlay = await bridge.mixedPlaylistsGet(playlistId);
          applyOverlay(playlistId, overlay);
        } catch {}
      },

      importPaths: async (playlistId, paths, options) => {
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (!bridge?.mixedPlaylistsImportFiles || paths.length === 0) {
          return null;
        }
        set({ importingPlaylistId: playlistId });
        try {
          const result = await bridge.mixedPlaylistsImportFiles(
            playlistId,
            paths,
            options,
          );
          if (result?.overlay) {
            applyOverlay(playlistId, result.overlay);
          }
          return result;
        } finally {
          set({ importingPlaylistId: null });
        }
      },

      pickFiles: async (playlistId, options) => {
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (!bridge?.mixedPlaylistsPickFiles) return null;
        set({ importingPlaylistId: playlistId });
        try {
          const result = await bridge.mixedPlaylistsPickFiles(
            playlistId,
            options,
          );
          if (result?.overlay) {
            applyOverlay(playlistId, result.overlay);
          }
          return result;
        } finally {
          set({ importingPlaylistId: null });
        }
      },

      addEntries: async (playlistId, entries, options) => {
        if (entries.length === 0) return null;
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (bridge?.mixedPlaylistsAddEntries) {
          const result = await bridge.mixedPlaylistsAddEntries(
            playlistId,
            entries,
            options,
          );
          if (result?.overlay) {
            applyOverlay(playlistId, result.overlay);
          }
          return result;
        }
        // Fallback for non-Electron environments (e.g. unit tests)
        const skipDuplicates = options?.skipDuplicates ?? true;
        const existing = get().overlays[playlistId] ?? {
          playlistId,
          localItems: [],
          order: [],
          updatedAt: new Date().toISOString(),
        };
        const known = new Set(existing.localItems.map((i) => i.trackId));
        const localItems = [...existing.localItems];
        const order = [...existing.order];
        const added = [];
        let duplicates = 0;
        for (const entry of entries) {
          if (skipDuplicates && known.has(entry.trackId)) {
            duplicates += 1;
            continue;
          }
          const itemId = `${LOCAL_PLAYLIST_ITEM_PREFIX}${crypto.randomUUID()}`;
          const item = {
            itemId,
            trackId: entry.trackId,
            fileId: localFileId(entry.trackId),
            ...(entry.filePath ? { filePath: entry.filePath } : {}),
            title: entry.title,
            artist: entry.artist,
            ...(entry.album ? { album: entry.album } : {}),
            durationMs: entry.durationMs,
            fileName: entry.fileName ?? `${entry.title}.mp3`,
            mimeType: entry.mimeType ?? "audio/mpeg",
            ...(entry.coverFile ? { coverFile: entry.coverFile } : {}),
            addedAt: new Date().toISOString(),
            missing: false,
          };
          localItems.push(item);
          order.push(`local:${itemId}`);
          known.add(entry.trackId);
          added.push(item);
        }
        const overlay: MixedPlaylistOverlayView = {
          playlistId,
          localItems,
          order,
          updatedAt: new Date().toISOString(),
        };
        applyOverlay(playlistId, overlay);
        return { added, duplicates, failed: [], overlay };
      },

      removeItems: async (playlistId, itemIds) => {
        if (itemIds.length === 0) return;
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (bridge?.mixedPlaylistsRemoveItems) {
          const next = await bridge.mixedPlaylistsRemoveItems(
            playlistId,
            itemIds,
          );
          applyOverlay(playlistId, next);
          return;
        }
        const existing = get().overlays[playlistId];
        if (!existing) return;
        const removing = new Set(itemIds);
        const nextItems = existing.localItems.filter(
          (item) => !removing.has(item.itemId),
        );
        const nextOrder = existing.order.filter((key) => {
          if (!key.startsWith("local:")) return true;
          return !removing.has(key.slice("local:".length));
        });
        applyOverlay(
          playlistId,
          nextItems.length > 0
            ? {
                ...existing,
                localItems: nextItems,
                order: nextOrder,
                updatedAt: new Date().toISOString(),
              }
            : null,
        );
      },

      setOrder: async (playlistId, order) => {
        const existing = get().overlays[playlistId];
        if (!existing) return;
        // Optimistic update so UI doesn't flicker
        applyOverlay(playlistId, {
          ...existing,
          order: [...order],
          updatedAt: new Date().toISOString(),
        });
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (bridge?.mixedPlaylistsSetOrder) {
          const saved = await bridge.mixedPlaylistsSetOrder(playlistId, order);
          if (saved) applyOverlay(playlistId, saved);
        }
      },

      relinkPick: async (playlistId, itemId, titleHint) => {
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (!bridge?.mixedPlaylistsRelinkPick) return null;
        const updated = await bridge.mixedPlaylistsRelinkPick(
          playlistId,
          itemId,
          titleHint,
        );
        if (updated) {
          await get().load(true);
        }
        return updated;
      },

      relinkFile: async (playlistId, itemId, filePath) => {
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (!bridge?.mixedPlaylistsRelinkFile) return null;
        const updated = await bridge.mixedPlaylistsRelinkFile(
          playlistId,
          itemId,
          filePath,
        );
        if (updated) {
          await get().load(true);
        }
        return updated;
      },

      deletePlaylist: async (playlistId) => {
        applyOverlay(playlistId, null);
        const bridge =
          typeof window !== "undefined" ? window.linerElectron : undefined;
        if (bridge?.mixedPlaylistsDelete) {
          await bridge.mixedPlaylistsDelete(playlistId).catch(() => undefined);
        }
      },

      markTrackMissing: (trackId, missing) => {
        set((state) => {
          let changed = false;
          const next: Record<string, MixedPlaylistOverlayView> = {};
          for (const [pid, overlay] of Object.entries(state.overlays)) {
            let overlayChanged = false;
            const localItems = overlay.localItems.map((item) => {
              if (item.trackId === trackId && item.missing !== missing) {
                overlayChanged = true;
                changed = true;
                return { ...item, missing };
              }
              return item;
            });
            next[pid] = overlayChanged ? { ...overlay, localItems } : overlay;
          }
          return changed ? { overlays: next } : state;
        });
      },
    };
  },
);
