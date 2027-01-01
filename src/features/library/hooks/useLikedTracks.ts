import { useEffect, useSyncExternalStore } from "react";
import {
  api,
  getAuthSession,
  toClientTrack,
  toContractTrack,
} from "@/shared/api";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { notifyLibraryChanged } from "./usePlaylists";
import type { Track } from "@/shared/types";

type LikedData = { tracks: Track[]; total: number };
const EMPTY: LikedData = { tracks: [], total: 0 };
const SAVED_LIKED_KEY = "liner_liked_tracks_v1";
const MAX_PERSISTED_LIKED_TRACKS = 500;
let cache: LikedData = EMPTY;
let loaded = false;
let fetchedFromServer = false;
let hasCachedData = false;
let hydrated = false;
let loadFailed = false;
let request: Promise<void> | null = null;
let reloadQueued = false;
const listeners = new Set<() => void>();
let view = { data: cache, isLoading: true, error: false };

function sessionUserId(): string | null {
  return getAuthSession()?.user?.id ?? null;
}

function readSavedLiked(): LikedData | null {
  try {
    const raw = localStorage.getItem(SAVED_LIKED_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { userId?: string; data?: LikedData };
    const userId = sessionUserId();
    return userId && saved.userId === userId && saved.data ? saved.data : null;
  } catch {
    return null;
  }
}

function saveLiked() {
  try {
    const userId = sessionUserId();
    if (!userId) return;
    const boundedTracks = cache.tracks.slice(0, MAX_PERSISTED_LIKED_TRACKS);
    localStorage.setItem(
      SAVED_LIKED_KEY,
      JSON.stringify({
        userId,
        data: { tracks: boundedTracks, total: cache.total },
      }),
    );
  } catch {
    return;
  }
}

function forgetSavedLiked() {
  try {
    localStorage.removeItem(SAVED_LIKED_KEY);
  } catch {
    return;
  }
}

function hydrateOnce() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  const saved = readSavedLiked();
  if (!saved) return;
  cache = saved;
  hasCachedData = true;
  view = buildView(false);
}

const optimisticOverrides = new Map<string, boolean>();
const desiredLikes = new Map<string, boolean>();
const syncingLikes = new Set<string>();
const likeWaiters = new Map<
  string,
  Array<{ resolve: () => void; reject: (error: unknown) => void }>
>();
const likeSettledEpoch = new Map<string, number>();
let likeEpoch = 0;

function buildView(isLoading: boolean): {
  data: LikedData;
  isLoading: boolean;
  error: boolean;
} {
  const error = loadFailed;
  if (optimisticOverrides.size === 0) return { data: cache, isLoading, error };

  let tracks = cache.tracks.filter(
    (t) => optimisticOverrides.get(t.id) !== false,
  );
  for (const [id, liked] of optimisticOverrides) {
    if (liked && !tracks.some((t) => t.id === id)) {
      tracks = [
        {
          id,
          title: "",
          artists: "",
          artistId: undefined,
          coverUrl: "",
          durationMs: 0,
          playCount: 0,
        } as Track,
        ...tracks,
      ];
    }
  }
  return { data: { tracks, total: tracks.length }, isLoading, error };
}

function emit(isLoading = false) {
  view = buildView(isLoading);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot() {
  hydrateOnce();
  return view;
}

const SERVER_SNAPSHOT = { data: EMPTY, isLoading: true, error: false };

function load(force = false): Promise<void> {
  hydrateOnce();
  if (request) {
    if (force) reloadQueued = true;
    return request;
  }
  const session = getAuthSession();
  if (!session?.accessToken) {
    cache = EMPTY;
    loaded = false;
    fetchedFromServer = false;
    hasCachedData = false;
    forgetSavedLiked();
    emit(false);
    return Promise.resolve();
  }
  if (loaded && !force) return Promise.resolve();

  if (!loaded && !hasCachedData) emit(true);

  const startEpoch = likeEpoch;
  const owner = session.user?.id ?? null;
  request = (async () => {
    const tracks: Track[] = [];
    let cursor: string | undefined;
    do {
      const page = await api.listLikedTracks(100, cursor);
      tracks.push(
        ...page.items.map(({ track, likedAt }) => ({
          ...toClientTrack(track),
          addedAt: likedAt,
        })),
      );
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    if ((getAuthSession()?.user?.id ?? null) !== owner) return;
    cache = { tracks, total: tracks.length };
    loaded = true;
    fetchedFromServer = true;
    hasCachedData = true;
    loadFailed = false;
    saveLiked();
    dropConfirmedOverrides(startEpoch);
  })()
    .catch(() => {
      if ((getAuthSession()?.user?.id ?? null) !== owner) return;
      if (!fetchedFromServer && !hasCachedData) cache = EMPTY;
      loaded = fetchedFromServer;
      loadFailed = true;
    })
    .finally(() => {
      request = null;
      emit(false);
      if (reloadQueued) {
        reloadQueued = false;
        void load(true);
      }
    });
  return request;
}

function dropConfirmedOverrides(startEpoch: number) {
  for (const id of optimisticOverrides.keys()) {
    if (syncingLikes.has(id)) continue;
    if ((likeSettledEpoch.get(id) ?? 0) > startEpoch) continue;
    optimisticOverrides.delete(id);
    likeSettledEpoch.delete(id);
  }
}

export function isTrackLikedNow(trackId: string): boolean {
  const override = optimisticOverrides.get(trackId);
  if (override !== undefined) return override;
  return cache.tracks.some((t) => t.id === trackId);
}

function settleLikeWaiters(trackId: string, error?: unknown) {
  const waiters = likeWaiters.get(trackId) ?? [];
  likeWaiters.delete(trackId);
  for (const waiter of waiters) {
    if (error === undefined) waiter.resolve();
    else waiter.reject(error);
  }
}

function findKnownTrack(trackId: string): Track | undefined {
  const player = usePlayerStore.getState();
  if (player.currentTrack?.id === trackId) return player.currentTrack;
  const fromQueue = player.queue.find((item) => item.id === trackId);
  if (fromQueue) return fromQueue;
  return cache.tracks.find((item) => item.id === trackId);
}

async function syncTrackLike(trackId: string, confirmed: boolean) {
  syncingLikes.add(trackId);
  let serverLiked = confirmed;
  let sent = false;
  let failure: unknown;
  let knownTrack: Track | undefined;
  try {
    for (;;) {
      const wanted = desiredLikes.get(trackId);
      if (wanted === undefined || wanted === serverLiked) break;
      sent = true;
      if (wanted) {
        knownTrack = findKnownTrack(trackId);
        await api.likeTrack(
          trackId,
          knownTrack ? toContractTrack(knownTrack) : undefined,
        );
      } else {
        await api.unlikeTrack(trackId);
      }
      serverLiked = wanted;
    }
  } catch (error) {
    failure = error ?? new Error("like sync failed");
  }
  if (sent && serverLiked !== confirmed) {
    if (serverLiked) {
      if (knownTrack && !cache.tracks.some((t) => t.id === trackId)) {
        const nextTracks = [knownTrack, ...cache.tracks];
        cache = { tracks: nextTracks, total: nextTracks.length };
        hasCachedData = true;
      }
    } else {
      const nextTracks = cache.tracks.filter((t) => t.id !== trackId);
      cache = { tracks: nextTracks, total: nextTracks.length };
      hasCachedData = true;
    }
    saveLiked();
  }
  desiredLikes.delete(trackId);
  syncingLikes.delete(trackId);
  likeEpoch += 1;
  likeSettledEpoch.set(trackId, likeEpoch);
  optimisticOverrides.set(trackId, serverLiked);
  emit(false);
  settleLikeWaiters(trackId, failure);
  if (sent) notifyLibraryChanged();
}

export function setTrackLiked(trackId: string, liked: boolean): Promise<void> {
  const settled = new Promise<void>((resolve, reject) => {
    const waiters = likeWaiters.get(trackId) ?? [];
    waiters.push({ resolve, reject });
    likeWaiters.set(trackId, waiters);
  });
  const confirmed = isTrackLikedNow(trackId);
  desiredLikes.set(trackId, liked);
  optimisticOverrides.set(trackId, liked);
  emit(false);
  if (!syncingLikes.has(trackId)) void syncTrackLike(trackId, confirmed);
  return settled;
}

export function toggleTrackLike(trackId: string): {
  liked: boolean;
  settled: Promise<void>;
} {
  const liked = !isTrackLikedNow(trackId);
  return { liked, settled: setTrackLiked(trackId, liked) };
}

export function reloadLikedTracks(): Promise<void> {
  return load(true);
}

export function applyOptimisticLike(trackId: string): () => void {
  const prev = optimisticOverrides.get(trackId);
  optimisticOverrides.set(trackId, true);
  emit(false);
  return () => {
    if (prev === undefined) optimisticOverrides.delete(trackId);
    else optimisticOverrides.set(trackId, prev);
    emit(false);
  };
}

export function applyOptimisticUnlike(trackId: string): () => void {
  const prev = optimisticOverrides.get(trackId);
  optimisticOverrides.set(trackId, false);
  emit(false);
  return () => {
    if (prev === undefined) optimisticOverrides.delete(trackId);
    else optimisticOverrides.set(trackId, prev);
    emit(false);
  };
}

if (typeof window !== "undefined") {
  const handleRefresh = () => {
    const session = getAuthSession();
    if (!session?.accessToken) {
      cache = EMPTY;
      loaded = false;
      fetchedFromServer = false;
      hasCachedData = false;
      forgetSavedLiked();
      optimisticOverrides.clear();
      likeSettledEpoch.clear();
      emit(false);
    } else {
      void load(true);
    }
  };
  window.addEventListener("library:changed", handleRefresh);
  window.addEventListener("auth:changed", handleRefresh);
}

export const loadLikedTracks = load;
export const subscribeLikedTracks = subscribe;

export function likedTracksSnapshot(): {
  tracks: Track[];
  fromServer: boolean;
} {
  return { tracks: view.data.tracks, fromServer: fetchedFromServer };
}

export function useLikedTracks(_params?: { limit?: number; offset?: number }) {
  const state = useSyncExternalStore(
    subscribe,
    snapshot,
    () => SERVER_SNAPSHOT,
  );
  useEffect(() => {
    void load();
  }, []);
  return state;
}

export function useLikedTrackCount() {
  const { data, isLoading } = useLikedTracks();
  return { data: data.total, isLoading };
}
