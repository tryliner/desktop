import { memo, useCallback } from "react";
import { SongCardWithMenu } from "@/features/player";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { isReorderDragActive } from "@/shared/hooks/useListReorder";
import type { Track } from "@/shared/types";

interface TrackItemProps {
  track: Track;
  playlistId?: string;
  editable?: boolean;
  playlistTitle: string;
  playlistCoverUrl: string;
  allTracks: Track[];
  style?: React.CSSProperties;
  showReorderHandle?: boolean;
  onGrabStart?: (e: React.PointerEvent<HTMLDivElement>) => void;
  highlight?: string;
}

const PlaylistTrackItem = memo(function TrackItem({
  track,
  playlistId,
  editable,
  playlistTitle,
  playlistCoverUrl,
  allTracks,
  style,
  showReorderHandle,
  onGrabStart,
  highlight,
}: TrackItemProps) {
  const isCurrent = usePlayerStore(
    (state) => state.currentTrack?.id === track.id,
  );
  const handlePlay = useCallback(() => {
    if (isReorderDragActive()) return;
    const context = playlistId ? `playlist:${playlistId}` : playlistTitle;
    playerEngine.playTrack(track, allTracks, context, playlistCoverUrl);
  }, [track, allTracks, playlistId, playlistTitle, playlistCoverUrl]);

  return (
    <div style={style} data-reorder-item className="py-[2px]">
      <SongCardWithMenu
        id={track.id}
        className={`rounded-item transition-colors duration-150 ${
          isCurrent ? "bg-fill" : "bg-transparent hover:bg-fill-subtle"
        }`}
        title={track.title}
        artists={track.artists}
        artistId={track.artistId}
        artistList={track.artistList}
        coverUrl={track.coverUrl || playlistCoverUrl}
        playlistId={editable ? playlistId : undefined}
        playlistItemId={editable ? track.playlistItemId : undefined}
        playlistTitle={playlistTitle}
        showReorderHandle={showReorderHandle}
        onGrabStart={onGrabStart}
        highlight={highlight}
        duration={
          track.durationMs
            ? `${Math.floor(track.durationMs / 60000)}:${String(
                Math.floor((track.durationMs % 60000) / 1000),
              ).padStart(2, "0")}`
            : undefined
        }
        durationMs={track.durationMs}
        explicit={track.explicit}
        onPlay={handlePlay}
      />
    </div>
  );
});

export default PlaylistTrackItem;
