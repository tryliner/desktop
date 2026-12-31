import { memo, useCallback } from "react";
import {
  playerEngine,
  SongCardWithMenu,
  usePlayerStore,
} from "@/features/player";
import type { Track } from "@/shared/types";
import {
  formatHistoryDuration,
  formatListenedTime,
  type ListeningHistoryEntry,
} from "../lib/groupHistoryByDate";

export interface HistoryRowProps {
  entry: ListeningHistoryEntry;
  entryIndex: number;
  allTracks: Track[];
  contextLabel: string;
  locale: string;
}

export const HistoryRow = memo(function HistoryRow({
  entry,
  entryIndex,
  allTracks,
  contextLabel,
  locale,
}: HistoryRowProps) {
  const isCurrent = usePlayerStore(
    (state) => state.currentTrack?.id === entry.track.id,
  );
  const handlePlay = useCallback(() => {
    void playerEngine.playTrack(
      entry.track,
      allTracks,
      contextLabel,
      entry.track.coverUrl,
      entryIndex,
    );
  }, [entry.track, allTracks, contextLabel, entryIndex]);

  return (
    <SongCardWithMenu
      id={entry.track.id}
      title={entry.track.title}
      artists={entry.track.artists}
      artistId={entry.track.artistId}
      artistList={entry.track.artistList}
      albumId={entry.albumId}
      albumTitle={entry.albumTitle}
      coverUrl={entry.track.coverUrl}
      releaseDate={formatListenedTime(entry.listenedAt, locale)}
      duration={formatHistoryDuration(entry.track.durationMs)}
      durationMs={entry.track.durationMs}
      explicit={entry.track.explicit}
      className={
        isCurrent
          ? "rounded-item bg-fill transition-colors duration-150"
          : "rounded-item bg-transparent transition-colors duration-150 hover:bg-fill-subtle"
      }
      onPlay={handlePlay}
    />
  );
});

export function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-[16px] px-[24px] pt-[12px]">
      <div className="h-[18px] w-[84px] animate-pulse rounded bg-border-alpha-14" />
      <div className="flex flex-col gap-[8px] rounded-[14px] bg-fill-subtle p-[8px]">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-[16px] px-[8px] py-[8px]"
          >
            <div className="h-[48px] w-[48px] shrink-0 animate-pulse rounded-control bg-border-alpha-14" />
            <div className="flex flex-1 flex-col gap-[6px]">
              <div className="h-[15px] w-[42%] animate-pulse rounded bg-border-alpha-14" />
              <div className="h-[13px] w-[26%] animate-pulse rounded bg-border-alpha-14" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
