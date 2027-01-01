import { useEffect, useMemo, useRef, useState } from "react";
import type { Virtualizer } from "@tanstack/react-virtual";
import { preloadCoverArt } from "@/shared/cover/coverArt";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import type { Track } from "@/shared/types";
import type { PlaylistPreview, PlaylistViewData } from "./playlistViewData";

interface PlaylistRevealInput {
  id: string | null;
  isLoading: boolean;
  viewData: PlaylistViewData | null;
  preview: PlaylistPreview | undefined;
  visibleTracks: { track: Track; index: number }[];
  rowVirtualizer: Virtualizer<HTMLDivElement, Element>;
}

export function usePlaylistReveal({
  id,
  isLoading,
  viewData,
  preview,
  visibleTracks,
  rowVirtualizer,
}: PlaylistRevealInput) {
  const urlsToPreload = useMemo(() => {
    if (!viewData) return [];
    const urls = new Set<string>();
    if (viewData.coverUrl) urls.add(viewData.coverUrl);
    if (viewData.coverUrls) {
      for (const u of viewData.coverUrls) {
        if (u) urls.add(u);
      }
    }
    return Array.from(urls);
  }, [viewData]);

  const [imagesLoaded, setImagesLoaded] = useState(
    () => !isLoading && !!viewData,
  );
  const [skeletonExited, setSkeletonExited] = useState(
    () => !isLoading && !!viewData,
  );

  useEffect(() => {
    if (isLoading || !viewData) {
      setImagesLoaded(false);
      setSkeletonExited(false);
      return;
    }
    if (urlsToPreload.length === 0) {
      setImagesLoaded(true);
      return;
    }
    let active = true;
    let settled = false;
    const timer = setTimeout(() => {
      if (active && !settled) {
        settled = true;
        setImagesLoaded(true);
      }
    }, 150);

    const promises = urlsToPreload.map((url) => preloadCoverArt(url));

    Promise.all(promises).then(() => {
      if (active && !settled) {
        settled = true;
        clearTimeout(timer);
        setImagesLoaded(true);
      }
    });

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isLoading, viewData, urlsToPreload]);

  const isReady = !isLoading && !!viewData && imagesLoaded;
  const contentLayerRef = useRef<HTMLDivElement>(null);
  const swapsInPlace = Boolean(preview);

  useEffect(() => {
    if (!isReady || skeletonExited) return;
    let timer: ReturnType<typeof setTimeout>;
    const settle = () => {
      const layer = contentLayerRef.current;
      const shown =
        !swapsInPlace ||
        !layer ||
        Number(getComputedStyle(layer).opacity) >= 0.99;
      if (shown) setSkeletonExited(true);
      else timer = setTimeout(settle, 120);
    };
    timer = setTimeout(settle, 250);
    return () => clearTimeout(timer);
  }, [isReady, skeletonExited, swapsInPlace]);

  const playingId = usePlayerStore((state) => state.currentTrack?.id ?? null);
  const playingIdRef = useRef(playingId);
  playingIdRef.current = playingId;
  const scrolledToPlayingFor = useRef<string | null>(null);

  useEffect(() => {
    if (!skeletonExited || scrolledToPlayingFor.current === id) return;
    scrolledToPlayingFor.current = id;
    const current = playingIdRef.current;
    if (!current) return;
    const index = visibleTracks.findIndex(
      (entry) => entry.track.id === current,
    );
    if (index < 0) return;
    rowVirtualizer.scrollToIndex(index, { align: "center" });
  }, [skeletonExited, id, visibleTracks, rowVirtualizer]);

  return {
    isReady,
    skeletonExited,
    setSkeletonExited,
    contentLayerRef,
    swapsInPlace,
  };
}
