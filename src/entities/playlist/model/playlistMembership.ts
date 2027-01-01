import { api } from "@/shared/api";
import {
  activeRefreshes,
  applyMembership,
  bumpPlaylistGeneration,
  emit,
  failedAttempts,
  hydrateFromQueryCache,
  isCurrent,
  isExhausted,
  knownPlaylistIds,
  loaded,
  loading,
  membership,
  playlistGenerations,
  state,
  storeItems,
} from "./playlistMembershipState";
import {
  discardPendingTasks,
  loadPlaylistMembership,
} from "./playlistMembershipQueue";

export {
  getPlaylistMembershipItemId,
  isPlaylistMembershipReady,
  isTrackInPlaylist,
} from "./playlistMembershipState";

export function ensurePlaylistMemberships(
  playlistIds: string[],
  options: { retryFailed?: boolean } = {},
) {
  const seen = new Set<string>();
  for (const id of playlistIds) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    knownPlaylistIds.add(id);
    if (loaded.has(id) || loading.has(id) || activeRefreshes.has(id)) continue;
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
  const session = state.sessionGeneration;
  const generation = bumpPlaylistGeneration(playlistId);
  activeRefreshes.set(playlistId, generation);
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
  } finally {
    if (activeRefreshes.get(playlistId) === generation) {
      activeRefreshes.delete(playlistId);
    }
  }
}

function invalidateAndRevalidate(playlistId: string) {
  const hadActiveRefresh = activeRefreshes.has(playlistId);
  bumpPlaylistGeneration(playlistId);
  emit();
  if (hadActiveRefresh) void refreshPlaylistMembership(playlistId);
}

export function removeTrackFromPlaylistMembership(
  playlistId: string,
  trackId: string,
) {
  const map = membership.get(playlistId);
  if (!map?.delete(trackId)) return;
  invalidateAndRevalidate(playlistId);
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
    invalidateAndRevalidate(playlistId);
    return;
  }
}

function resetMembership() {
  state.sessionGeneration += 1;
  membership.clear();
  loaded.clear();
  failedAttempts.clear();
  playlistGenerations.clear();
  activeRefreshes.clear();
  knownPlaylistIds.clear();
  loading.clear();
  discardPendingTasks();
  emit();
}

function retryKnownPlaylists() {
  const ids = [...knownPlaylistIds].filter(
    (id) => !loaded.has(id) && !loading.has(id) && !activeRefreshes.has(id),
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
