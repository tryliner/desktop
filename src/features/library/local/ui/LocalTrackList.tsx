import {
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { SongCardWithMenu } from "@/features/player";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { localFileId } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import { useTranslation } from "@/languages";
import { formatTrackDuration } from "../lib/formatLocalDurations";
import { useLocalLibraryStore } from "@/shared/library/local/store/localLibraryStore";

const ROW_HEIGHT = 64;

interface LocalTrackRowProps {
  track: Track;
  queue: Track[];
  context: string;
  highlight?: string;
  top: number;
}

const LocalTrackRow = memo(function LocalTrackRow({
  track,
  queue,
  context,
  highlight,
  top,
}: LocalTrackRowProps) {
  const remove = useLocalLibraryStore((state) => state.remove);
  const play = useCallback(
    () => void playerEngine.playTrack(track, queue, context),
    [track, queue, context],
  );
  const removeFromDevice = useCallback(
    () => void remove([localFileId(track.id)]),
    [remove, track.id],
  );

  return (
    <div
      className="absolute left-0 top-0 w-full"
      style={{ height: ROW_HEIGHT, transform: `translateY(${top}px)` }}
    >
      <SongCardWithMenu
        id={track.id}
        title={track.title}
        artists={track.artists}
        coverUrl={track.coverUrl}
        duration={formatTrackDuration(track.durationMs)}
        durationMs={track.durationMs}
        highlight={highlight}
        onPlay={play}
        onRemoveFromDevice={removeFromDevice}
      />
    </div>
  );
});

interface LocalTrackListProps {
  entries: { track: Track; index: number }[];
  queue: Track[];
  highlight?: string;
  scrollRef: RefObject<HTMLDivElement | null>;
}

export default function LocalTrackList({
  entries,
  queue,
  highlight,
  scrollRef,
}: LocalTrackListProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);

  useLayoutEffect(() => {
    if (listRef.current) setScrollMargin(listRef.current.offsetTop);
  }, [entries.length]);

  const virtualizer = useVirtualizer({
    count: entries.length,
    scrollMargin,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
    getItemKey: (index) => entries[index]?.track.id ?? index,
  });

  return (
    <div
      ref={listRef}
      className="relative"
      style={{ height: virtualizer.getTotalSize() }}
    >
      {virtualizer.getVirtualItems().map((row) => {
        const entry = entries[row.index];
        if (!entry) return null;
        return (
          <LocalTrackRow
            key={entry.track.id}
            track={entry.track}
            queue={queue}
            context={t("library.local.title")}
            highlight={highlight}
            top={row.start - scrollMargin}
          />
        );
      })}
    </div>
  );
}
