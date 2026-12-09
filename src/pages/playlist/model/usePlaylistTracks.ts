import { useEffect, useMemo, useState, type RefObject } from "react";
import { useTrackSearch, useTrackSort } from "./library";
import type { Track } from "@/shared/types";
import type { PlaylistViewData } from "./playlistViewData";

export function usePlaylistTracks(
  viewData: PlaylistViewData | null,
  id: string | null,
  decodedId: string | null,
  scrollRef: RefObject<HTMLDivElement | null>,
) {
  const [optimisticTracks, setOptimisticTracks] = useState<Track[] | null>(
    null,
  );

  useEffect(() => {
    setOptimisticTracks(null);
  }, [viewData?.revision, decodedId]);

  const currentTracks = useMemo(() => {
    return optimisticTracks ?? viewData?.tracks ?? [];
  }, [optimisticTracks, viewData?.tracks]);

  const sort = useTrackSort(currentTracks, id);
  const sortedTracks = sort.sorted;
  const isSorted = sort.option !== "default";
  const search = useTrackSearch(sortedTracks, id);
  const isFiltering = search.matches !== null;
  const visibleTracks = useMemo(
    () =>
      search.matches ?? sortedTracks.map((track, index) => ({ track, index })),
    [search.matches, sortedTracks],
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [scrollRef, search.activeQuery, sort.option]);

  return {
    currentTracks,
    setOptimisticTracks,
    sort,
    sortedTracks,
    isSorted,
    search,
    isFiltering,
    visibleTracks,
  };
}
