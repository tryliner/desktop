import { useEffect, useMemo, useSyncExternalStore } from "react";
import { usePlaylistsList } from "../api/playlistQueries";
import { ensurePlaylistMemberships } from "./playlistMembership";
import {
  getVersion,
  isExhausted,
  isTrackInPlaylist,
  loaded,
  subscribe,
} from "./playlistMembershipState";

export interface TrackPlaylistMembership {
  inAnyPlaylist: boolean;
  ready: boolean;
}

export function usePlaylistMembershipVersion(): number {
  return useSyncExternalStore(subscribe, getVersion, () => 0);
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
