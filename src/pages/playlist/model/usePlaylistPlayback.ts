import { useCallback, useEffect } from "react";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import type { Track } from "@/shared/types";
import type { PlaylistViewData } from "./playlistViewData";

interface PlaylistPlaybackInput {
  decodedId: string | null;
  viewData: PlaylistViewData | null;
  sortedTracks: Track[];
  firstMatch: Track | undefined;
}

export function usePlaylistPlayback({
  decodedId,
  viewData,
  sortedTracks,
  firstMatch,
}: PlaylistPlaybackInput) {
  useEffect(() => {
    if (!decodedId || sortedTracks.length === 0) return;
    playerEngine.syncPlaylistTracks(`playlist:${decodedId}`, sortedTracks);
  }, [decodedId, sortedTracks]);

  const handleSearchSubmit = useCallback(() => {
    if (!firstMatch || !viewData) return;
    const context = decodedId ? `playlist:${decodedId}` : viewData.title;
    playerEngine.playTrack(
      firstMatch,
      sortedTracks,
      context,
      viewData.coverUrl,
    );
  }, [firstMatch, viewData, decodedId, sortedTracks]);

  const handlePlayAll = useCallback(() => {
    if (!sortedTracks.length || !viewData) return;
    const context = decodedId ? `playlist:${decodedId}` : viewData.title;
    playerEngine.clearQueue();
    playerEngine.playTrack(
      sortedTracks[0],
      sortedTracks,
      context,
      viewData.coverUrl,
    );
  }, [sortedTracks, viewData, decodedId]);

  const handleShufflePlay = useCallback(() => {
    if (!sortedTracks.length || !viewData) return;
    const context = decodedId ? `playlist:${decodedId}` : viewData.title;
    playerEngine.clearQueue();
    void playerEngine.playShuffled(sortedTracks, context, viewData.coverUrl);
  }, [sortedTracks, viewData, decodedId]);

  return { handleSearchSubmit, handlePlayAll, handleShufflePlay };
}
