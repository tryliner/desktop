import { evictPlaylistFromCache, playlistKeys } from "@/entities/playlist";
import { useAuthStore } from "@/entities/session";
import { useFriendsStore } from "@/features/friends";
import { reloadSavedItems } from "@/features/library";
import { useNotificationsStore } from "@/features/notifications";
import { useSharesStore } from "@/features/share";
import { api } from "@/shared/api";
import { getAuthSession } from "@/shared/api/auth-session";
import { queryClient } from "@/shared/cache/queryClient";
import {
  likedTrackKeys,
  reloadLikedTracks,
} from "@/shared/library/useLikedTracks";
import { useHiddenStore } from "@/shared/playback/store/hiddenStore";
import type { SyncChange, SyncTopic } from "@/shared/realtime/protocol";
import type { SyncEngine, SyncHandler } from "@/shared/realtime/syncEngine";

const SAVED_TYPES = ["album", "artist", "playlist"] as const;

function refreshPlaylists(change: SyncChange | null): Promise<void> {
  if (change?.op === "remove" && change.id) evictPlaylistFromCache(change.id);
  return queryClient.invalidateQueries(
    { queryKey: playlistKeys.all },
    { throwOnError: true },
  );
}

async function reloadLikes(): Promise<void> {
  await reloadLikedTracks();
  const owner = getAuthSession()?.user.id ?? "";
  const state = queryClient.getQueryState(likedTrackKeys.list(owner));
  if (state?.status === "error") throw new Error("likes did not load");
}

async function refreshIdentity(change: SyncChange | null): Promise<void> {
  if (change?.id) return;
  const user = await api.getMe();
  if (getAuthSession()?.user.id === user.id)
    useAuthStore.getState().setUser(user);
}

export const syncAdapters: Record<SyncTopic, SyncHandler> = {
  playlists: refreshPlaylists,
  likes: reloadLikes,
  saved: async (change) => {
    const types = change?.kind ? [change.kind] : SAVED_TYPES;
    const loaded = await Promise.all(types.map(reloadSavedItems));
    if (loaded.includes(false)) throw new Error("saved items did not load");
  },
  hidden: () =>
    useHiddenStore.getState().sync(getAuthSession()?.user.id ?? null),
  profile: refreshIdentity,
  notifications: () => useNotificationsStore.getState().load(),
  friends: () => useFriendsStore.getState().load(),
  shares: () => useSharesStore.getState().load(),
};

export function bindSyncAdapters(engine: SyncEngine): () => void {
  const off = Object.entries(syncAdapters).map(([topic, handler]) =>
    engine.on(topic as SyncTopic, handler),
  );
  return () => off.forEach((stop) => stop());
}
