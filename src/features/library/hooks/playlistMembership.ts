import { useEffect, useMemo, useSyncExternalStore } from "react";
import { api } from "@/shared/api";
import { queryCache } from "@/shared/cache/queryCache";
import type { LibraryPlaylistDetail } from "./usePlaylists";
import { usePlaylistsList } from "./usePlaylists";

const MAX_CONCURRENT = 4;

/** playlistId -> (trackId -> playlist item id) */
const membership = new Map<string, Map<string, string>>();
const loaded = new Set<string>();
const failed = new Set<string>();
const loading = new Map<string, Promise<Map<string, string>>>();

interface PendingTask {
  id: string;
  resolve: (value: Map<string, string>) => void;
  reject: (error: unknown) => void;
}

const queue: PendingTask[] = [];
let active = 0;
let version = 0;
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

function storeItems(items: { id: string; track: { id: string } }[]) {
  const map = new Map<string, string>();
  for (const item of items) map.set(item.track.id, item.id);
  return map;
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
  membership.set(playlistId, map);
  loaded.add(playlistId);
  return map;
}

function pump() {
  while (active < MAX_CONCURRENT && queue.length > 0) {
    const task = queue.shift()!;
    active += 1;
    void (async () => {
      try {
        const response = await api.readUserPlaylist(task.id);
        if (response.notModified) {
          task.resolve(membership.get(task.id) ?? new Map());
          return;
        }
        const map = storeItems(response.items);
        membership.set(task.id, map);
        loaded.add(task.id);
        failed.delete(task.id);
        emit();
        task.resolve(map);
      } catch (error) {
        failed.add(task.id);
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
  if (cached) {
    emit();
    return Promise.resolve(cached);
  }
  const promise = new Promise<Map<string, string>>((resolve, reject) => {
    queue.push({ id: playlistId, resolve, reject });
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

export function ensurePlaylistMemberships(playlistIds: string[]) {
  const seen = new Set<string>();
  for (const id of playlistIds) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (loaded.has(id) || failed.has(id) || loading.has(id)) continue;
    if (hydrateFromQueryCache(id)) {
      emit();
      continue;
    }
    void loadPlaylistMembership(id).catch(() => undefined);
  }
}

/** Re-reads one playlist after an add/remove so we have its item ids fresh. */
export async function refreshPlaylistMembership(
  playlistId: string,
): Promise<void> {
  failed.delete(playlistId);
  try {
    const response = await api.readUserPlaylist(playlistId);
    if (response.notModified) return;
    membership.set(playlistId, storeItems(response.items));
    loaded.add(playlistId);
    emit();
  } catch {
    failed.add(playlistId);
  }
}

export function removeTrackFromPlaylistMembership(
  playlistId: string,
  trackId: string,
) {
  const map = membership.get(playlistId);
  if (!map?.delete(trackId)) return;
  emit();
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

export function useIsTrackInAnyPlaylist(trackId: string | undefined): boolean {
  const { data: playlistData } = usePlaylistsList();
  const playlistIds = useMemo(
    () => (playlistData?.playlists ?? []).map((playlist) => playlist.id),
    [playlistData],
  );
  useSyncExternalStore(subscribe, getVersion, () => 0);

  useEffect(() => {
    if (trackId) ensurePlaylistMemberships(playlistIds);
  }, [trackId, playlistIds]);

  if (!trackId) return false;
  return playlistIds.some((id) => isTrackInPlaylist(id, trackId));
}

/** test helper: clears the in-memory membership cache */
export function resetPlaylistMembership() {
  membership.clear();
  loaded.clear();
  failed.clear();
  loading.clear();
  queue.length = 0;
  active = 0;
  emit();
}
