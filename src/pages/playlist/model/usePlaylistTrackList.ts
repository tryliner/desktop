import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useReorderPlaylistTracks } from "./library";
import { useListReorder } from "@/shared/hooks";
import type { Track } from "@/shared/types";
import type { PlaylistViewData } from "./playlistViewData";

export const PLAYLIST_ROW_HEIGHT = 68;

interface PlaylistTrackListInput {
  scrollRef: RefObject<HTMLDivElement | null>;
  viewData: PlaylistViewData | null;
  decodedId: string | null;
  canEdit: boolean;
  currentTracks: Track[];
  visibleTracks: { track: Track; index: number }[];
  hasNoMatches: boolean;
  setOptimisticTracks: Dispatch<SetStateAction<Track[] | null>>;
}

export function usePlaylistTrackList({
  scrollRef,
  viewData,
  decodedId,
  canEdit,
  currentTracks,
  visibleTracks,
  hasNoMatches,
  setOptimisticTracks,
}: PlaylistTrackListInput) {
  const reorderTracks = useReorderPlaylistTracks();
  const trackListContainerRef = useRef<HTMLDivElement>(null);

  const handleReorderCommit = useCallback(
    (fromIndex: number, toIndex: number, movingTrack: Track) => {
      if (!decodedId || !viewData || !canEdit) return;
      if (fromIndex === toIndex || !movingTrack.playlistItemId) return;

      const nextList = [...currentTracks];
      const [item] = nextList.splice(fromIndex, 1);
      nextList.splice(toIndex, 0, item);

      const nextItem = nextList[toIndex + 1];
      const beforeItemId = nextItem ? (nextItem.playlistItemId ?? null) : null;

      setOptimisticTracks(nextList);

      reorderTracks.mutate({
        playlistId: decodedId,
        itemId: movingTrack.playlistItemId,
        beforeItemId,
        revision: viewData.revision,
      });
    },
    [
      currentTracks,
      decodedId,
      canEdit,
      reorderTracks,
      viewData,
      setOptimisticTracks,
    ],
  );

  const reorder = useListReorder<Track>({
    items: currentTracks,
    scrollContainerRef: scrollRef,
    listContainerRef: trackListContainerRef,
    itemHeight: PLAYLIST_ROW_HEIGHT,
    onReorder: handleReorderCommit,
    edgeThreshold: 80,
    maxScrollSpeed: 22,
  });

  const [listScrollMargin, setListScrollMargin] = useState(0);
  const listShown = currentTracks.length > 0 && !hasNoMatches;
  useLayoutEffect(() => {
    const list = trackListContainerRef.current;
    const hero = scrollRef.current?.firstElementChild;
    if (!list) return;
    const measure = () => setListScrollMargin(list.offsetTop);
    measure();
    if (!hero || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    return () => observer.disconnect();
  }, [scrollRef, listShown, viewData]);

  const rowVirtualizer = useVirtualizer({
    scrollMargin: listScrollMargin,
    count: visibleTracks.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => PLAYLIST_ROW_HEIGHT,
    overscan: 25,
    getItemKey: (index) =>
      visibleTracks[index]?.track.playlistItemId ??
      visibleTracks[index]?.track.id ??
      index,
  });

  return {
    ...reorder,
    trackListContainerRef,
    listScrollMargin,
    rowVirtualizer,
  };
}

export type PlaylistTrackListState = ReturnType<typeof usePlaylistTrackList>;
