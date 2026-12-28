import { queryCache } from "@/shared/cache/queryCache";
import type { LibraryPlaylistDetail } from "./usePlaylists";

export const MAX_CONCURRENT = 4;
export const MAX_LOAD_ATTEMPTS = 2;

export const membership = new Map<string, Map<string, string>>();
export const loaded = new Set<string>();
export const failedAttempts = new Map<string, number>();
export const loading = new Map<string, Promise<Map<string, string>>>();
export const playlistGenerations = new Map<string, number>();
export const knownPlaylistIds = new Set<string>();
export const state = { sessionGeneration: 0 };

let version = 0;
const listeners = new Set<() => void>();

export function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getVersion() {
  return version;
}

export function bumpPlaylistGeneration(playlistId: string) {
  const next = (playlistGenerations.get(playlistId) ?? 0) + 1;
  playlistGenerations.set(playlistId, next);
  return next;
}

export function isCurrent(
  session: number,
  playlistId: string,
  generation: number,
) {
  return (
    session === state.sessionGeneration &&
    (playlistGenerations.get(playlistId) ?? 0) === generation
  );
}

export function isExhausted(playlistId: string) {
  return (failedAttempts.get(playlistId) ?? 0) >= MAX_LOAD_ATTEMPTS;
}

export function storeItems(items: { id: string; track: { id: string } }[]) {
  const map = new Map<string, string>();
  for (const item of items) map.set(item.track.id, item.id);
  return map;
}

export function applyMembership(playlistId: string, map: Map<string, string>) {
  membership.set(playlistId, map);
  loaded.add(playlistId);
  failedAttempts.delete(playlistId);
  emit();
}

export function hydrateFromQueryCache(
  playlistId: string,
): Map<string, string> | null {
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
