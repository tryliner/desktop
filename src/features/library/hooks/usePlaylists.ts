import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  api,
  getAuthSession,
  mediaUrl,
  toClientTrack,
  type ApiUserPlaylistDetails,
  type ApiUserPlaylistItem,
} from "@/shared/api";
import type { UserPlaylist } from "@/shared/contracts";
import { statusOf } from "@/features/connectivity";
import { queryCache } from "@/shared/cache/queryCache";
import { mixedLocalItemToTrack } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import {
  extractMergedCovers,
  mergePlaylistTracks,
  useMixedPlaylistsStore,
} from "../local/store/mixedPlaylistsStore";

export interface LibraryPlaylistSummary {
  id: string;
  title: string;
  description: string | null;
  trackCount: number;
  coverUrl: string;
  coverUrls: string[];
  customCover: boolean;
  updatedAt: string;
  createdAt: string;
  revision: number;
  isPublic: boolean;
  author?: UserPlaylist["author"];
  sourcePlaylistId?: string | null;
}

export interface LibraryPlaylistDetail {
  id: string;
  ownerId: string;
  owner: ApiUserPlaylistDetails["owner"];
  author: UserPlaylist["author"];
  title: string;
  description: string | null;
  trackCount: number;
  coverUrl: string;
  coverUrls: string[];
  customCover: boolean;
  revision: number;
  isPublic: boolean;
  tracks: Track[];
  durationMs?: number;
  partial?: boolean;
}

const FIRST_PAGE_SIZE = 100;

type PlaylistList = { playlists: LibraryPlaylistSummary[]; total: number };

function extractCovers(items: ApiUserPlaylistItem[]): string[] {
  return items
    .map((i) => (i.track.cover ? mediaUrl(i.track.cover.url) : ""))
    .filter(Boolean)
    .filter((url, idx, arr) => arr.indexOf(url) === idx)
    .slice(0, 4);
}

const EMPTY: PlaylistList = { playlists: [], total: 0 };
let cache = EMPTY;
let loaded = false;
let request: Promise<void> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelayMs = 0;

const SAVED_LIST_KEY = "liner_playlists_list_v1";
const RECHECK_AFTER_MS = 60_000;
let hydrated = false;
let lastCheckedAt = 0;

function sessionUserId(): string | null {
  return getAuthSession()?.user?.id ?? null;
}

function readSavedList(): PlaylistList | null {
  try {
    const raw = localStorage.getItem(SAVED_LIST_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { userId?: string; list?: PlaylistList };
    const userId = sessionUserId();
    return userId && saved.userId === userId && saved.list ? saved.list : null;
  } catch {
    return null;
  }
}

function saveList() {
  try {
    const userId = sessionUserId();
    if (!userId) return;
    localStorage.setItem(
      SAVED_LIST_KEY,
      JSON.stringify({ userId, list: cache }),
    );
  } catch {
    return;
  }
}

function forgetSavedList() {
  try {
    localStorage.removeItem(SAVED_LIST_KEY);
  } catch {
    return;
  }
}

function hydrateOnce() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  const saved = readSavedList();
  if (!saved) return;
  cache = saved;
  view = { data: cache, error: undefined, isLoading: false };
}

const FIRST_RETRY_MS = 5_000;
const MAX_RETRY_MS = 60_000;

function retryLater() {
  if (retryTimer) return;
  retryDelayMs = retryDelayMs
    ? Math.min(retryDelayMs * 2, MAX_RETRY_MS)
    : FIRST_RETRY_MS;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void load();
  }, retryDelayMs);
}
const listeners = new Set<() => void>();
let view = { data: cache, error: undefined as unknown, isLoading: true };

function toSummary(playlist: UserPlaylist): LibraryPlaylistSummary {
  const own = playlist.coverUrl ? mediaUrl(playlist.coverUrl) : "";
  const mosaic = playlist.coverUrls.map((url) => mediaUrl(url)).filter(Boolean);
  const coverUrls = own ? [own] : mosaic;
  return {
    ...playlist,
    coverUrl: coverUrls[0] ?? "",
    coverUrls,
    customCover: Boolean(own),
  };
}

export function rememberCreatedPlaylist(playlist: UserPlaylist) {
  if (cache.playlists.some((p) => p.id === playlist.id)) return;
  cache = {
    playlists: [toSummary(playlist), ...cache.playlists],
    total: cache.total + 1,
  };
  saveList();
  emit(view.error);
}

export function notifyLibraryChanged() {
  window.dispatchEvent(new Event("library:changed"));
}

// optimistically drop playlist from store so ui reacts instantly without waiting on network
export function evictPlaylistFromCache(id: string) {
  cache = {
    playlists: cache.playlists.filter((p) => p.id !== id),
    total: Math.max(0, cache.total - 1),
  };
  queryCache.delete(`playlist:detail:${id}`);
  queryCache.delete(`playlist:etag:${id}`);
  saveList();
  emit();
}

// the visibility shown in the list and the cached details before the server answers (or after it refused)
export function applyPlaylistVisibility(id: string, isPublic: boolean) {
  cache = {
    ...cache,
    playlists: cache.playlists.map((p) =>
      p.id === id ? { ...p, isPublic } : p,
    ),
  };
  const detailKey = `playlist:detail:${id}`;
  const detail = queryCache.get<LibraryPlaylistDetail>(detailKey);
  if (detail) queryCache.set(detailKey, { ...detail, isPublic });
  saveList();
  emit(view.error);
}

function emit(error?: unknown, isLoading = false) {
  view = { data: cache, error, isLoading };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot() {
  return view;
}

const SERVER_SNAPSHOT = {
  data: EMPTY,
  error: undefined as unknown,
  isLoading: true,
};

function load(force = false): Promise<void> {
  if (request) return request;
  const session = getAuthSession();
  if (!session?.accessToken) {
    cache = EMPTY;
    loaded = false;
    emit();
    return Promise.resolve();
  }
  if (loaded && !force) return Promise.resolve();

  hydrateOnce();
  if (!loaded && cache === EMPTY) emit(undefined, true);

  let failure: unknown;
  request = (async () => {
    const response = await api.listPlaylists();
    const playlists = response.items.map(toSummary);

    cache = { playlists, total: playlists.length };
    loaded = true;
    lastCheckedAt = Date.now();
    retryDelayMs = 0;
    saveList();
  })()
    .catch((err) => {
      failure = err;
      if (!loaded) {
        if (!readSavedList()) cache = EMPTY;
        retryLater();
      }
    })
    .finally(() => {
      request = null;
      emit(failure);
    });
  return request;
}

if (typeof window !== "undefined") {
  const handleRefresh = (event: Event) => {
    const session = getAuthSession();
    if (!session?.accessToken) {
      cache = EMPTY;
      loaded = false;
      forgetSavedList();
      emit();
    } else {
      if (event.type === "auth:changed") {
        const saved = readSavedList();
        cache = saved ?? EMPTY;
        emit(undefined, !saved);
      }
      void load(true);
    }
  };
  const recheck = () => {
    if (!loaded || Date.now() - lastCheckedAt < RECHECK_AFTER_MS) return;
    void load(true);
  };
  window.addEventListener("focus", recheck);
  window.addEventListener("library:changed", handleRefresh);
  window.addEventListener("auth:changed", handleRefresh);
}

function toTrack(item: ApiUserPlaylistItem): Track {
  const base = toClientTrack(item.track);
  return {
    ...base,
    playlistItemId: item.id,
    addedAt: item.addedAt,
  };
}

export function usePlaylistsList() {
  hydrateOnce();
  const state = useSyncExternalStore(
    subscribe,
    snapshot,
    () => SERVER_SNAPSHOT,
  );
  const overlays = useMixedPlaylistsStore((s) => s.overlays);
  const loadMixed = useMixedPlaylistsStore((s) => s.load);

  useEffect(() => {
    void load();
    void loadMixed();
  }, [loadMixed]);

  const data = useMemo(() => {
    const hasAnyOverlay = Object.keys(overlays).length > 0;
    if (!hasAnyOverlay || state.data.playlists.length === 0) return state.data;
    const playlists = state.data.playlists.map((playlist) => {
      const overlay = overlays[playlist.id];
      if (!overlay || overlay.localItems.length === 0) return playlist;
      if (playlist.customCover) {
        return {
          ...playlist,
          trackCount: playlist.trackCount + overlay.localItems.length,
        };
      }
      const localCovers = overlay.localItems
        .map((item) => mixedLocalItemToTrack(item).coverUrl)
        .filter(Boolean);
      const coverUrls = [
        ...playlist.coverUrls,
        ...localCovers.filter((url) => !playlist.coverUrls.includes(url)),
      ].slice(0, 4);
      return {
        ...playlist,
        trackCount: playlist.trackCount + overlay.localItems.length,
        coverUrl: coverUrls[0] ?? playlist.coverUrl,
        coverUrls,
      };
    });
    return { ...state.data, playlists };
  }, [overlays, state.data]);

  return { ...state, data };
}

// `partial`: a first page, the rest of the items (nextCursor) is still loading
function toDetail({
  playlist,
  owner,
  items,
  nextCursor,
}: ApiUserPlaylistDetails): LibraryPlaylistDetail {
  const own = playlist.coverUrl ? mediaUrl(playlist.coverUrl) : "";
  const covers = own ? [own] : extractCovers(items);
  return {
    id: playlist.id,
    ownerId: playlist.ownerId,
    owner,
    author: playlist.author ?? null,
    title: playlist.title,
    description: playlist.description,
    trackCount: playlist.trackCount,
    coverUrl: covers[0] ?? "",
    coverUrls: covers,
    customCover: Boolean(own),
    revision: playlist.revision,
    isPublic: playlist.isPublic,
    tracks: items.map(toTrack),
    durationMs: playlist.durationMs,
    ...(nextCursor !== null ? { partial: true } : {}),
  };
}

export function usePlaylist(id: string | null) {
  const cacheKey = id ? `playlist:detail:${id}` : null;
  const cached = cacheKey
    ? queryCache.get<LibraryPlaylistDetail>(cacheKey)
    : undefined;
  const [data, setData] = useState<LibraryPlaylistDetail | null>(
    cached ?? null,
  );
  const [error, setError] = useState<unknown>();
  const [isLoading, setIsLoading] = useState(!cached && Boolean(id));
  const overlay = useMixedPlaylistsStore((s) =>
    id ? s.overlays[id] : undefined,
  );
  const loadMixed = useMixedPlaylistsStore((s) => s.load);
  const refreshMixed = useMixedPlaylistsStore((s) => s.refreshPlaylist);

  useEffect(() => {
    if (!id) return;
    void loadMixed().then(() => refreshMixed(id));
  }, [id, loadMixed, refreshMixed]);

  useEffect(() => {
    if (!id || !cacheKey) {
      setData(null);
      setIsLoading(false);
      return;
    }

    const initial = queryCache.get<LibraryPlaylistDetail>(cacheKey);
    if (initial) {
      setData(initial);
      setIsLoading(false);
    } else {
      setData(null);
      setIsLoading(true);
    }
    let active = true;

    const etagKey = `playlist:etag:${id}`;
    let complete = false;

    const fetchFirstPage = async () => {
      try {
        const response = await api.readUserPlaylist(id, {
          limit: FIRST_PAGE_SIZE,
        });
        if (!active || complete || response.notModified) return;
        const detail = toDetail(response);
        setData(detail);
        setIsLoading(false);
      } catch {}
    };

    const fetchDetail = async (isBackground = false) => {
      if (!isBackground && !queryCache.get(cacheKey)) setIsLoading(true);
      const etag = queryCache.get(cacheKey)
        ? queryCache.get<string>(etagKey)
        : undefined;
      try {
        const response = await api.readUserPlaylist(id, { etag });
        if (!active) return;
        complete = true;
        if (response.notModified) return;

        const detail = toDetail(response);
        queryCache.set(cacheKey, detail);
        if (response.etag) queryCache.set(etagKey, response.etag);
        else queryCache.delete(etagKey);
        setData(detail);
        setError(undefined);
      } catch (err) {
        if (!active) return;
        if (statusOf(err) === 404) {
          complete = true;
          queryCache.delete(cacheKey);
          queryCache.delete(etagKey);
          setData(null);
        }
        setError(err);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    if (!initial) void fetchFirstPage();
    void fetchDetail(Boolean(initial));
    const refresh = () => {
      void fetchDetail(true);
      void refreshMixed(id);
    };
    window.addEventListener("library:changed", refresh);
    return () => {
      active = false;
      window.removeEventListener("library:changed", refresh);
    };
  }, [id, cacheKey, refreshMixed]);

  const mergedData = useMemo(() => {
    if (!data) return null;
    if (!overlay || overlay.localItems.length === 0) return data;
    const tracks = mergePlaylistTracks(data.tracks, overlay);
    const localDurationMs = overlay.localItems.reduce(
      (sum, item) => sum + (item.durationMs || 0),
      0,
    );
    const coverUrls = data.customCover
      ? data.coverUrls
      : extractMergedCovers(tracks, data.coverUrls);
    return {
      ...data,
      tracks,
      trackCount: data.trackCount + overlay.localItems.length,
      durationMs: (data.durationMs ?? 0) + localDurationMs,
      coverUrl: coverUrls[0] ?? data.coverUrl,
      coverUrls,
    };
  }, [data, overlay]);

  return { data: mergedData, error, isLoading };
}
