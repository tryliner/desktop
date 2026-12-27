import { useEffect, useMemo, useSyncExternalStore } from "react";
import { api } from "@/shared/api";
import { queryCache } from "@/shared/cache/queryCache";
import type { LibraryPlaylistDetail } from "./usePlaylists";
import { usePlaylistsList } from "./usePlaylists";

const MAX_CONCURRENT = 4;
const MAX_LOAD_ATTEMPTS = 2;

const membership = new Map<string, Map<string, string>>();
const loaded = new Set<string>();
const failedAttempts = new Map<string, number>();
const loading = new Map<string, Promise<Map<string, string>>>();
const playlistGenerations = new Map<string, number>();
const knownPlaylistIds = new Set<string>();

let sessionGeneration = 0;
let active = 0;
let version = 0;

interface PendingTask {
  id: string;
  session: number;
  generation: number;
  resolve: (value: Map<string, string>) => void;
  reject: (error: unknown) => void;
}

const queue: PendingTask[] = [];
const listeners = new Set<() => void>();

function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVersion() {
  return version;
}

function bumpPlaylistGeneration(playlistId: string) {
  const next = (playlistGenerations.get(playlistId) ?? 0) + 1;
  playlistGenerations.set(playlistId, next);
  return next;
}

function isCurrent(session: number, playlistId: string, generation: number) {
  return (
    session === sessionGeneration &&
    (playlistGenerations.get(playlistId) ?? 0) === generation
  );
}

function isExhausted(playlistId: string) {
  return (failedAttempts.get(playlistId) ?? 0) >= MAX_LOAD_ATTEMPTS;
}

function storeItems(items: { id: string; track: { id: string } }[]) {
  const map = new Map<string, string>();
  for (const item of items) map.set(item.track.id, item.id);
  return map;
}

function applyMembership(playlistId: string, map: Map<string, string>) {
  membership.set(playlistId, map);
  loaded.add(playlistId);
  failedAttempts.delete(playlistId);
  emit();
}

function hydrateFromQueryCache(playlistId: string): Map<string, string> | null {
  const detail = queryCache.get<LibraryPlaylistDetail>(
    `playlist:detail:${playlistId}`,
  );
  if (!detail || detail.partial) return null;
  const map = new Map<string, string>();
  for (const track of detail.tracks) {
    if (track.playlistItemId) map.set(track.id, track.playlistItemId);
  }
  bumpPlaylistGeneration(playlistId);
  applyMembership(playlistId, map);
  return map;
}

function pump() {
  while (active < MAX_CONCURRENT && queue.length > 0) {
    const task = queue.shift()!;
    active += 1;
    void (async () => {
      try {
        const response = await api.readUserPlaylist(task.id);
        if (!isCurrent(task.session, task.id, task.generation)) {
          task.resolve(membership.get(task.id) ?? new Map());
          return;
        }
        if (response.notModified) {
          task.resolve(membership.get(task.id) ?? new Map());
          return;
        }
        const map = storeItems(response.items);
        applyMembership(task.id, map);
        task.resolve(map);
      } catch (error) {
        if (isCurrent(task.session, task.id, task.generation)) {
          failedAttempts.set(task.id, (failedAttempts.get(task.id) ?? 0) + 1);
          emit();
        }
        task.reject(error);
      } finally {
        active -= 1;
        pump();
      }
    })();
  }
}

function loadPlaylistMembership(
  playlistId: string,
): Promise<Map<string, string>> {
  const existing = loading.get(playlistId);
  if (existing) return existing;
  if (loaded.has(playlistId)) {
    return Promise.resolve(membership.get(playlistId) ?? new Map());
  }
  const cached = hydrateFromQueryCache(playlistId);
  if (cached) return Promise.resolve(cached);
  const promise = new Promise<Map<string, string>>((resolve, reject) => {
    queue.push({
      id: playlistId,
      session: sessionGeneration,
      generation: playlistGenerations.get(playlistId) ?? 0,
      resolve,
      reject,
    });
  });
  loading.set(playlistId, promise);
  promise
    .catch(() => undefined)
    .finally(() => {
      if (loading.get(playlistId) === promise) loading.delete(playlistId);
    });
  pump();
  return promise;
}

export function ensurePlaylistMemberships(
  playlistIds: string[],
  options: { retryFailed?: boolean } = {},
) {
  const seen = new Set<string>();
  for (const id of playlistIds) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    knownPlaylistIds.add(id);
    if (loaded.has(id) || loading.has(id)) continue;
    if (isExhausted(id)) {
      if (!options.retryFailed) continue;
      failedAttempts.delete(id);
    }
    if (hydrateFromQueryCache(id)) continue;
    void loadPlaylistMembership(id).catch(() => undefined);
  }
}

export async function refreshPlaylistMembership(
  playlistId: string,
): Promise<void> {
  const session = sessionGeneration;
  const generation = bumpPlaylistGeneration(playlistId);
  failedAttempts.delete(playlistId);
  try {
    const response = await api.readUserPlaylist(playlistId);
    if (!isCurrent(session, playlistId, generation)) return;
    if (response.notModified) return;
    applyMembership(playlistId, storeItems(response.items));
  } catch {
    if (isCurrent(session, playlistId, generation)) {
      failedAttempts.set(playlistId, (failedAttempts.get(playlistId) ?? 0) + 1);
      emit();
    }
  }
}

export function removeTrackFromPlaylistMembership(
  playlistId: string,
  trackId: string,
) {
  const map = membership.get(playlistId);
  if (!map?.delete(trackId)) return;
  bumpPlaylistGeneration(playlistId);
  emit();
}

export function removePlaylistItemFromMembership(
  playlistId: string,
  itemId: string,
) {
  const map = membership.get(playlistId);
  if (!map) return;
  for (const [trackId, id] of map) {
    if (id !== itemId) continue;
    map.delete(trackId);
    bumpPlaylistGeneration(playlistId);
    emit();
    return;
  }
}

export function getPlaylistMembershipItemId(
  playlistId: string,
  trackId: string,
): string | null {
  return membership.get(playlistId)?.get(trackId) ?? null;
}

export function isTrackInPlaylist(
  playlistId: string,
  trackId: string,
): boolean {
  return Boolean(membership.get(playlistId)?.has(trackId));
}

export function usePlaylistMembershipVersion(): number {
  return useSyncExternalStore(subscribe, getVersion, () => 0);
}

export interface TrackPlaylistMembership {
  inAnyPlaylist: boolean;
  ready: boolean;
}

export function useIsTrackInAnyPlaylist(
  trackId: string | undefined,
): TrackPlaylistMembership {
  const { data: playlistData } = usePlaylistsList();
  const playlistIds = useMemo(
    () => (playlistData?.playlists ?? []).map((playlist) => playlist.id),
    [playlistData],
  );
  useSyncExternalStore(subscribe, getVersion, () => 0);

  useEffect(() => {
    if (trackId) ensurePlaylistMemberships(playlistIds);
  }, [trackId, playlistIds]);

  if (!trackId) return { inAnyPlaylist: false, ready: true };
  return {
    inAnyPlaylist: playlistIds.some((id) => isTrackInPlaylist(id, trackId)),
    ready: playlistIds.every((id) => loaded.has(id) || isExhausted(id)),
  };
}

function resetMembership() {
  sessionGeneration += 1;
  membership.clear();
  loaded.clear();
  failedAttempts.clear();
  playlistGenerations.clear();
  knownPlaylistIds.clear();
  loading.clear();
  const pending = queue.splice(0);
  for (const task of pending) {
    task.reject(new Error("playlist membership session changed"));
  }
  emit();
}

function retryKnownPlaylists() {
  const ids = [...knownPlaylistIds].filter(
    (id) => !loaded.has(id) && !loading.has(id),
  );
  for (const id of ids) failedAttempts.delete(id);
  if (ids.length > 0) ensurePlaylistMemberships(ids);
}

if (typeof window !== "undefined") {
  window.addEventListener("auth:changed", resetMembership);
  window.addEventListener("online", retryKnownPlaylists);
  window.addEventListener("focus", retryKnownPlaylists);
}

export function resetPlaylistMembership() {
  resetMembership();
}
