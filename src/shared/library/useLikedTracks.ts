import { useCallback, useEffect, useSyncExternalStore } from "react";
import { queryOptions } from "@tanstack/react-query";
import { api, toClientTrack, toContractTrack } from "@/shared/api";
import {
  getAuthSession,
  subscribeAuthSession,
} from "@/shared/api/auth-session";
import { queryClient } from "@/shared/cache/queryClient";
import {
  LIBRARY_QUERY_ROOT,
  onLibraryChanged,
  refreshLibrary,
} from "@/shared/cache/libraryCache";
import {
  readScreenCache,
  subscribeScreenCache,
  writeScreenCache,
} from "@/shared/cache/screenCache";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import type { Track } from "@/shared/types";

type LikedData = { tracks: Track[]; total: number };
type LikedFetch = LikedData & { startEpoch: number };
type LikedView = { data: LikedData; isLoading: boolean; error: boolean };

const EMPTY: LikedData = { tracks: [], total: 0 };

export const likedTrackKeys = {
  all: [LIBRARY_QUERY_ROOT, "likes"] as const,
  list: (owner: string) => [LIBRARY_QUERY_ROOT, "likes", owner] as const,
};

const listeners = new Set<() => void>();
let view: LikedView = { data: EMPTY, isLoading: true, error: false };
let appliedFetch: LikedFetch | undefined;

const optimisticOverrides = new Map<string, boolean>();
const desiredLikes = new Map<string, boolean>();
const syncingLikes = new Set<string>();
const likeWaiters = new Map<
  string,
  Array<{ resolve: () => void; reject: (error: unknown) => void }>
>();
const likeSettledEpoch = new Map<string, number>();
let likeEpoch = 0;

function sessionOwner(): string | null {
  const session = getAuthSession();
  if (!session?.accessToken) return null;
  return session.user?.id ?? "";
}

function likedQuery(owner: string) {
  return queryOptions({
    queryKey: likedTrackKeys.list(owner),
    queryFn: async (): Promise<LikedFetch> => {
      const startEpoch = likeEpoch;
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
      return { tracks, total: tracks.length, startEpoch };
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

function currentState() {
  const owner = sessionOwner();
  if (owner === null) return null;
  return queryClient.getQueryState<LikedFetch>(likedTrackKeys.list(owner));
}

const savedLikesKey = (owner: string) => `library:likes:${owner}`;

function savedLikes(): LikedData | undefined {
  const owner = sessionOwner();
  return owner
    ? readScreenCache<LikedData>(savedLikesKey(owner))?.data
    : undefined;
}

function knownLikes(): LikedData | undefined {
  const data = currentState()?.data;
  return data ? { tracks: data.tracks, total: data.total } : savedLikes();
}

function buildView(): LikedView {
  const owner = sessionOwner();
  const state = currentState();
  const known = knownLikes();
  const base = known ?? EMPTY;
  const isLoading =
    owner !== null &&
    !known &&
    (!state || state.status === "pending" || state.fetchStatus === "fetching");
  const error = owner !== null && state?.status === "error";
  if (optimisticOverrides.size === 0) return { data: base, isLoading, error };

  let tracks = base.tracks.filter(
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

function emit() {
  view = buildView();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot() {
  return view;
}

const SERVER_SNAPSHOT: LikedView = {
  data: EMPTY,
  isLoading: true,
  error: false,
};

const ignore = () => undefined;

function load(): Promise<void> {
  const owner = sessionOwner();
  if (owner === null) {
    emit();
    return Promise.resolve();
  }
  return queryClient.fetchQuery(likedQuery(owner)).then(ignore, ignore);
}

async function reload(): Promise<void> {
  const owner = sessionOwner();
  if (owner === null) {
    emit();
    return;
  }
  const running = queryClient
    .getQueryCache()
    .find({ queryKey: likedTrackKeys.list(owner), exact: true });
  if (running?.state.fetchStatus === "fetching") {
    await running.fetch().catch(ignore);
  }
  await queryClient
    .fetchQuery({ ...likedQuery(owner), staleTime: 0 })
    .then(ignore, ignore);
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
  return Boolean(knownLikes()?.tracks.some((t) => t.id === trackId));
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
  return knownLikes()?.tracks.find((item) => item.id === trackId);
}

async function syncTrackLike(trackId: string, confirmed: boolean) {
  syncingLikes.add(trackId);
  let serverLiked = confirmed;
  let sent = false;
  let failure: unknown;
  try {
    for (;;) {
      const wanted = desiredLikes.get(trackId);
      if (wanted === undefined || wanted === serverLiked) break;
      sent = true;
      if (wanted) {
        const known = findKnownTrack(trackId);
        await api.likeTrack(
          trackId,
          known ? toContractTrack(known) : undefined,
        );
      } else {
        await api.unlikeTrack(trackId);
      }
      serverLiked = wanted;
    }
  } catch (error) {
    failure = error ?? new Error("like sync failed");
  }
  desiredLikes.delete(trackId);
  syncingLikes.delete(trackId);
  likeEpoch += 1;
  likeSettledEpoch.set(trackId, likeEpoch);
  optimisticOverrides.set(trackId, serverLiked);
  emit();
  settleLikeWaiters(trackId, failure);
  if (sent) refreshLibrary();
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
  emit();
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
  return reload();
}

export function applyOptimisticLike(trackId: string): () => void {
  const prev = optimisticOverrides.get(trackId);
  optimisticOverrides.set(trackId, true);
  emit();
  return () => {
    if (prev === undefined) optimisticOverrides.delete(trackId);
    else optimisticOverrides.set(trackId, prev);
    emit();
  };
}

export function applyOptimisticUnlike(trackId: string): () => void {
  const prev = optimisticOverrides.get(trackId);
  optimisticOverrides.set(trackId, false);
  emit();
  return () => {
    if (prev === undefined) optimisticOverrides.delete(trackId);
    else optimisticOverrides.set(trackId, prev);
    emit();
  };
}

function forgetLikes() {
  optimisticOverrides.clear();
  likeSettledEpoch.clear();
  appliedFetch = undefined;
  queryClient.removeQueries({ queryKey: likedTrackKeys.all });
  emit();
}

queryClient.getQueryCache().subscribe((event) => {
  const key = event.query.queryKey;
  if (key[0] !== LIBRARY_QUERY_ROOT || key[1] !== "likes") return;
  if (key[2] !== sessionOwner()) return;
  const data = event.query.state.data as LikedFetch | undefined;
  if (data && data !== appliedFetch) {
    appliedFetch = data;
    dropConfirmedOverrides(data.startEpoch);
    if (key[2]) {
      const { tracks, total } = data;
      writeScreenCache(savedLikesKey(String(key[2])), { tracks, total });
    }
  }
  emit();
});

let stopWatchingSavedLikes: (() => void) | undefined;

function watchSavedLikes(owner: string | null) {
  stopWatchingSavedLikes?.();
  stopWatchingSavedLikes = owner
    ? subscribeScreenCache(savedLikesKey(owner), emit)
    : undefined;
}

let lastOwner = sessionOwner();
watchSavedLikes(lastOwner);

subscribeAuthSession(() => {
  const owner = sessionOwner();
  if (owner === lastOwner) return;
  lastOwner = owner;
  watchSavedLikes(owner);
  if (owner === null) forgetLikes();
  else void reload();
});

onLibraryChanged(() => {
  if (sessionOwner() === null) forgetLikes();
  else void reload();
});

export const loadLikedTracks = load;
export const subscribeLikedTracks = subscribe;

export function likedTracksSnapshot(): {
  tracks: Track[];
  fromServer: boolean;
} {
  return {
    tracks: view.data.tracks,
    fromServer: Boolean(currentState()?.data),
  };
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

export function useToggleTrackLike() {
  return useCallback(
    (
      trackId: string,
      options?: {
        onSuccess?: (liked: boolean) => void;
        onError?: (error: unknown) => void;
      },
    ): boolean => {
      const { liked, settled } = toggleTrackLike(trackId);
      settled.then(
        () => options?.onSuccess?.(liked),
        (error) => options?.onError?.(error),
      );
      return liked;
    },
    [],
  );
}
