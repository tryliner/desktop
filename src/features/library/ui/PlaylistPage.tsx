import { useSearchParams } from "react-router-dom";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { PlaylistByline } from "./PlaylistByline";
import PlayIcon from "@/shared/ui/PlayIcon";
import { preloadCoverArt } from "@/features/covers/lib/coverArt";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  memo,
  Suspense,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import PlaylistPageSkeleton from "./PlaylistPageSkeleton";
import {
  useToast,
  ReorderDropPlaceholder,
  FloatingDragCard,
  CoverBanner,
  BANNER_TITLE_CLASS,
  HERO_SUBTITLE_CLASS,
  HeroMeta,
  HERO_BUTTON_CLASS,
  HERO_GLASS_BUTTON_CLASS,
  HERO_GLASS_CLASS,
  ListPanel,
  overlayScrollbar,
} from "@/shared/ui";
import { useLikesCover } from "../hooks/useLikesCover";
import { useSavedTracksStore } from "../saved";
import { isSavedTrack } from "@/shared/media/saved";
import { useAuthStore } from "@/features/auth";
import { userDisplayName } from "@/entities/user";
import {
  AddLine,
  CheckCircleLine,
  More1Fill,
  PlaylistFill,
  CheckLine,
  ShareForwardLine,
} from "@mingcute/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LuImageOff,
  LuImagePlus,
  LuPencil,
  LuTrash2,
  LuText,
  LuShuffle,
  LuGlobe,
  LuLock,
  LuPlus,
  LuArrowUpRight,
} from "react-icons/lu";
import Button from "@/shared/ui/Button";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import SongCardWithMenu from "@/features/player/ui/SongCardWithMenu";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useModalStore } from "../store/modalStore";
import { usePlaylistCover } from "../hooks/usePlaylistCover";
import {
  usePlaylist,
  usePlaylistsList,
  useLikedTracks,
  reloadLikedTracks,
  usePlaylistVisibility,
  useCopyPlaylist,
} from "../hooks";
import { notifyLibraryChanged } from "../hooks/usePlaylists";
import { useTrackSelection } from "../hooks/useTrackSelection";
import {
  computeMultiTrackReorder,
  reorderTracksInPlaylistBatch,
} from "../services/playlistBatchOperations";
import SelectionActionBar from "./SelectionActionBar";
import { statusOf } from "@/features/connectivity";
import { useListReorder } from "@/shared/hooks";
import { playerEngine, usePlayerStore } from "@/features/player";
import type { Track } from "@/shared/types";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import {
  useTrackSearch,
  TrackSearchField,
  TrackSearchEmpty,
} from "./TrackSearch";
import { useTrackSort, TrackSortMenu } from "./TrackSort";

function trackSelectionKey(track: Track, fallbackIndex: number): string {
  return track.playlistItemId ?? `${track.id}::${fallbackIndex}`;
}

interface TrackItemProps {
  track: Track;
  rowKey: string;
  rowIndex: number;
  playlistId?: string;
  editable?: boolean;
  playlistTitle: string;
  playlistCoverUrl: string;
  allTracks: Track[];
  style?: React.CSSProperties;
  showReorderHandle?: boolean;
  onGrabStart?: (e: React.PointerEvent<HTMLDivElement>) => void;
  highlight?: string;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (key: string, index: number, e: React.MouseEvent) => void;
}

const TrackItem = memo(function TrackItem({
  track,
  rowKey,
  rowIndex,
  playlistId,
  editable,
  playlistTitle,
  playlistCoverUrl,
  allTracks,
  style,
  showReorderHandle,
  onGrabStart,
  highlight,
  selectionMode = false,
  selected = false,
  onToggleSelect,
}: TrackItemProps) {
  const isCurrent = usePlayerStore(
    (state) => state.currentTrack?.id === track.id,
  );
  const handlePlay = useCallback(() => {
    if (typeof window !== "undefined" && window.__linerWasDragging) return;
    const context = playlistId ? `playlist:${playlistId}` : playlistTitle;
    playerEngine.playTrack(track, allTracks, context, playlistCoverUrl);
  }, [track, allTracks, playlistId, playlistTitle, playlistCoverUrl]);

  const handleToggleSelect = useCallback(
    (e: React.MouseEvent) => {
      onToggleSelect?.(rowKey, rowIndex, e);
    },
    [onToggleSelect, rowIndex, rowKey],
  );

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
        track={track}
        selectionMode={selectionMode}
        selected={selected}
        onToggleSelect={onToggleSelect ? handleToggleSelect : undefined}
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

/** the square cover above the name: one cover, or a 2×2 grid of the first four */
function PlaylistHeroCover({
  urls,
  title,
  likesCover,
}: {
  urls: string[];
  title: string;
  likesCover?: string;
}) {
  if (urls.length === 0 && !likesCover) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <PlaylistFill size={48} className="text-border-alpha-33" />
      </div>
    );
  }
  if (urls.length === 0) {
    return (
      <img
        src={likesCover}
        alt={title}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover select-none"
      />
    );
  }
  if (urls.length === 1) {
    return (
      <CoverImage
        src={urls[0]}
        alt={title}
        fill
        sizes="280px"
        className="object-cover"
        draggable={false}
        unoptimized
      />
    );
  }
  const cells = urls.slice(0, 4);
  return (
    <div className="absolute inset-0 grid grid-cols-2 gap-[1.5px] bg-border-alpha-8">
      {cells.map((url, i) => {
        const spanFull = cells.length === 3 && i === 0;
        return (
          <div
            key={i}
            className={`relative overflow-hidden${spanFull ? " row-span-2" : ""}`}
          >
            <CoverImage
              src={url}
              alt={`${title} cover ${i + 1}`}
              fill
              sizes="140px"
              className="object-cover"
              draggable={false}
              unoptimized
            />
          </div>
        );
      })}
    </div>
  );
}

function LibraryPlaylistContent() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id");
  const isLikesMode = id === "likes";
  const saveLikedEnabled = useSavedTracksStore((state) => state.enabled);
  useSavedTracksStore((state) => state.records);
  const currentUser = useAuthStore((state) => state.user);
  const likesOwnerName = userDisplayName(currentUser);
  const decodedId = id ? decodeURIComponent(id) : null;
  const scrollRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [reorderingBusy, setReorderingBusy] = useState(false);
  const [reorderProgressLabel, setReorderProgressLabel] = useState<
    string | null
  >(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const descriptionRef = useRef<HTMLParagraphElement>(null);

  const {
    data: playlistDetail,
    isLoading: playlistLoading,
    error: playlistError,
  } = usePlaylist(isLikesMode ? null : decodedId);

  const {
    data: likesData,
    isLoading: likesLoading,
    error: likesError,
  } = useLikedTracks(isLikesMode ? { limit: 1000, offset: 0 } : undefined);

  const loadFailed = isLikesMode
    ? likesError && likesData.tracks.length === 0
    : !playlistDetail &&
      playlistError !== undefined &&
      statusOf(playlistError) !== 404;

  const isLoading = isLikesMode ? likesLoading : playlistLoading;

  const viewData = (() => {
    if (isLikesMode) {
      if (!likesData) return null;
      const tracks: Track[] = (likesData.tracks ?? []).map((t) => ({
        ...t,
        playCount: 0,
      }));
      return {
        title: t("playlist.liked_songs"),
        bio: "",
        countLabel: t("common.tracks", { count: tracks.length }),
        coverUrl: "",
        coverUrls: [] as string[],
        tracks,
        revision: 0,
      };
    }
    if (!playlistDetail) return null;
    const bio = playlistDetail.description?.trim() ?? "";
    return {
      title: playlistDetail.title || t("playlist.untitled_playlist"),
      bio,
      countLabel: t("common.tracks", { count: playlistDetail.trackCount }),
      coverUrl: playlistDetail.coverUrl || "",
      coverUrls:
        playlistDetail.coverUrls ??
        (playlistDetail.coverUrl ? [playlistDetail.coverUrl] : []),
      tracks: playlistDetail.tracks,
      durationMs: playlistDetail.durationMs,
      revision: playlistDetail.revision,
    };
  })();
  const likesCover = useLikesCover();
  const { data: playlistList } = usePlaylistsList();
  const summary = isLikesMode
    ? undefined
    : playlistList?.playlists?.find((playlist) => playlist.id === decodedId);
  const preview = isLikesMode
    ? {
        title: t("playlist.liked_songs"),
        subtitle: likesOwnerName || undefined,
        coverUrls: [] as string[],
      }
    : summary
      ? {
          title: summary.title || t("playlist.untitled_playlist"),
          subtitle: summary.description?.trim() || undefined,
          coverUrls:
            summary.coverUrls?.length > 0
              ? summary.coverUrls
              : summary.coverUrl
                ? [summary.coverUrl]
                : [],
        }
      : undefined;

  useEffect(() => {
    if (isEditingTitle && titleRef.current) {
      titleRef.current.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(titleRef.current);
      range.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (isEditingDescription && descriptionRef.current) {
      descriptionRef.current.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(descriptionRef.current);
      range.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }, [isEditingDescription]);

  const trackListContainerRef = useRef<HTMLDivElement>(null);
  const [optimisticTracks, setOptimisticTracks] = useState<Track[] | null>(
    null,
  );
  const liveRevisionRef = useRef(viewData?.revision ?? 0);

  useEffect(() => {
    if (typeof viewData?.revision === "number") {
      liveRevisionRef.current = viewData.revision;
    }
  }, [viewData?.revision]);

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

  const orderedSelectionKeys = useMemo(
    () =>
      visibleTracks.map(({ track, index }) => trackSelectionKey(track, index)),
    [visibleTracks],
  );
  const selection = useTrackSelection({ orderedKeys: orderedSelectionKeys });
  const clearSelection = selection.clear;

  useEffect(() => {
    clearSelection();
  }, [clearSelection, decodedId]);

  const selectedTracks = useMemo(
    () =>
      visibleTracks
        .filter(({ track, index }) =>
          selection.isSelected(trackSelectionKey(track, index)),
        )
        .map(({ track }) => track),
    [selection, visibleTracks],
  );

  // results start at the top, not wherever the full list was scrolled to
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [search.activeQuery, sort.option]);

  useEffect(() => {
    if (!decodedId || sortedTracks.length === 0) return;
    playerEngine.syncPlaylistTracks(`playlist:${decodedId}`, sortedTracks);
  }, [decodedId, sortedTracks]);

  const handleSearchSubmit = useCallback(() => {
    const first = search.matches?.[0];
    if (!first || !viewData) return;
    const context = decodedId ? `playlist:${decodedId}` : viewData.title;
    playerEngine.playTrack(
      first.track,
      sortedTracks,
      context,
      viewData.coverUrl,
    );
  }, [search.matches, viewData, decodedId, sortedTracks]);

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

  const { toast } = useToast();
  const [addedToQueue, setAddedToQueue] = useState(false);

  const handleAddToQueue = useCallback(() => {
    if (!sortedTracks.length || !viewData) return;
    for (const track of sortedTracks) {
      playerEngine.addToQueue(track);
    }
    const playlistTitle = viewData.title || t("playlist.untitled_playlist");
    toast(t("playlist.added_to_queue"), "info", {
      description: playlistTitle,
    });
    setAddedToQueue(true);
    const timer = setTimeout(() => {
      setAddedToQueue(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [sortedTracks, viewData, toast, t]);

  // the list store answers a visibility change at once, the details only after a reload
  const isPublic = summary?.isPublic ?? playlistDetail?.isPublic ?? false;
  const { changeVisibility, sharePlaylist } = usePlaylistVisibility();

  const canEdit =
    !isLikesMode &&
    (playlistDetail
      ? playlistDetail.ownerId === currentUser?.id
      : Boolean(summary));
  const isVisitor = !isLikesMode && !canEdit && Boolean(playlistDetail);
  const cover = usePlaylistCover(canEdit ? decodedId : null);
  const hasCustomCover =
    summary?.customCover ?? playlistDetail?.customCover ?? false;
  const savedCopy = isVisitor
    ? playlistList?.playlists?.find(
        (playlist) => playlist.sourcePlaylistId === decodedId,
      )
    : undefined;
  const originalAuthor = canEdit
    ? (playlistDetail?.author ?? summary?.author ?? null)
    : null;
  const navigate = useStableNavigate();
  const { copyPlaylist, isCopying } = useCopyPlaylist();
  const saveLabel = t(
    savedCopy ? "playlist.open_copy" : "common.save_to_library",
  );
  const handleSaveOrOpen = useCallback(() => {
    if (savedCopy) {
      navigate(`/library/playlist?id=${encodeURIComponent(savedCopy.id)}`);
    } else if (decodedId) {
      void copyPlaylist(decodedId);
    }
  }, [savedCopy, decodedId, navigate, copyPlaylist]);

  const handleShare = useCallback(() => {
    if (decodedId) {
      sharePlaylist(decodedId, isPublic, viewData?.title, viewData?.coverUrl);
    }
  }, [decodedId, isPublic, sharePlaylist, viewData?.title, viewData?.coverUrl]);

  const commitReorder = useCallback(
    async (nextList: Track[], announceProgress = false) => {
      if (!decodedId || !viewData || !canEdit || reorderingBusy) return;
      const previousTracks = currentTracks;
      setOptimisticTracks(nextList);
      setReorderingBusy(true);
      try {
        const res = await reorderTracksInPlaylistBatch({
          playlistId: decodedId,
          currentTracks: previousTracks,
          nextTracks: nextList,
          revision: liveRevisionRef.current,
          onProgress: (p) => {
            if (announceProgress && p.total > 1) {
              setReorderProgressLabel(
                t("playlist.batch.reordering_progress", {
                  done: p.completed,
                  total: p.total,
                }),
              );
            }
          },
        });
        liveRevisionRef.current = res.revision;
        notifyLibraryChanged();
        if (res.failedCount > 0) {
          setOptimisticTracks(null);
          toast(t("playlist.batch.reorder_failed"), "error");
        } else if (announceProgress && res.movedCount > 1) {
          toast(t("playlist.batch.reordered"), "checkmark");
        }
      } catch {
        setOptimisticTracks(null);
        toast(t("playlist.batch.reorder_failed"), "error");
      } finally {
        setReorderingBusy(false);
        setReorderProgressLabel(null);
      }
    },
    [canEdit, currentTracks, decodedId, reorderingBusy, t, toast, viewData],
  );

  const handleReorderCommit = useCallback(
    (fromIndex: number, toIndex: number, movingTrack: Track) => {
      if (!decodedId || !viewData || !canEdit) return;
      if (fromIndex === toIndex || !movingTrack.playlistItemId) return;

      const movingKey = trackSelectionKey(movingTrack, fromIndex);
      if (selection.selectedCount > 1 && selection.isSelected(movingKey)) {
        const selectedIdxList = currentTracks
          .map((tr, i) =>
            selection.isSelected(trackSelectionKey(tr, i)) ? i : -1,
          )
          .filter((i) => i >= 0);
        const target = toIndex > fromIndex ? toIndex + 1 : toIndex;
        const nextList = computeMultiTrackReorder(
          currentTracks,
          selectedIdxList,
          target,
        );
        void commitReorder(nextList, true);
        return;
      }

      const nextList = [...currentTracks];
      const [item] = nextList.splice(fromIndex, 1);
      nextList.splice(toIndex, 0, item);
      void commitReorder(nextList, false);
    },
    [canEdit, commitReorder, currentTracks, decodedId, selection, viewData],
  );

  const canReorderList = Boolean(
    canEdit && decodedId && !isFiltering && !isSorted && !reorderingBusy,
  );

  const selectedPlaylistIndices = useMemo(() => {
    if (!canReorderList) return [];
    const out: number[] = [];
    for (let i = 0; i < currentTracks.length; i++) {
      if (selection.isSelected(trackSelectionKey(currentTracks[i], i))) {
        out.push(i);
      }
    }
    return out;
  }, [canReorderList, currentTracks, selection]);

  const canMoveUp =
    canReorderList &&
    selectedPlaylistIndices.length > 0 &&
    selectedPlaylistIndices[0] > 0;
  const canMoveDown =
    canReorderList &&
    selectedPlaylistIndices.length > 0 &&
    selectedPlaylistIndices[selectedPlaylistIndices.length - 1] <
      currentTracks.length - 1;

  const handleMoveSelected = useCallback(
    (mode: "top" | "up" | "down" | "bottom") => {
      if (!canReorderList || selectedPlaylistIndices.length === 0) return;
      let targetIndex: number;
      if (mode === "top") {
        targetIndex = 0;
      } else if (mode === "bottom") {
        targetIndex = currentTracks.length;
      } else if (mode === "up") {
        targetIndex = Math.max(0, selectedPlaylistIndices[0] - 1);
      } else {
        targetIndex = Math.min(
          currentTracks.length,
          selectedPlaylistIndices[selectedPlaylistIndices.length - 1] + 2,
        );
      }
      const nextList = computeMultiTrackReorder(
        currentTracks,
        selectedPlaylistIndices,
        targetIndex,
      );
      void commitReorder(nextList, true);
    },
    [canReorderList, commitReorder, currentTracks, selectedPlaylistIndices],
  );

  const handleToggleSelectRow = useCallback(
    (key: string, index: number, e: React.MouseEvent) => {
      selection.toggle(key, index, { shiftKey: Boolean(e.shiftKey) });
    },
    [selection],
  );

  const handleAddSelectedToQueue = useCallback(() => {
    if (selectedTracks.length === 0) return;
    for (const track of selectedTracks) {
      playerEngine.addToQueue(track);
    }
    toast(t("common.added_to_queue"), "checkmark", {
      description: t("common.tracks", { count: selectedTracks.length }),
    });
    selection.clear();
  }, [selectedTracks, selection, t, toast]);

  const handleAddSelectedToPlaylist = useCallback(() => {
    if (selectedTracks.length === 0) return;
    const first = selectedTracks[0];
    useModalStore.getState().openAddToPlaylist({
      id: first.id,
      title: first.title,
      artists: first.artists,
      coverUrl: first.coverUrl || viewData?.coverUrl || "",
      tracks: selectedTracks,
      sourceType: "tracks",
      sourceTitle: t("playlist.selection.selected_count", {
        count: selectedTracks.length,
      }),
      sourceSubtitle: viewData?.title,
      sourceCoverUrl: first.coverUrl || viewData?.coverUrl || "",
      playlists: playlistList?.playlists ?? [],
    });
  }, [
    playlistList?.playlists,
    selectedTracks,
    t,
    viewData?.coverUrl,
    viewData?.title,
  ]);

  const handleRemoveSelected = useCallback(() => {
    if (!decodedId || !canEdit || selectedTracks.length === 0) return;
    const first = selectedTracks[0];
    useModalStore.getState().openRemoveFromPlaylist({
      trackId: first.id,
      playlistItemId: first.playlistItemId,
      trackTitle: first.title,
      trackArtists: first.artists,
      trackCoverUrl: first.coverUrl || viewData?.coverUrl || "",
      playlistId: decodedId,
      playlistTitle: viewData?.title,
      tracks: selectedTracks,
      onRemoved: () => {
        selection.clear();
      },
    });
  }, [
    canEdit,
    decodedId,
    selectedTracks,
    selection,
    viewData?.coverUrl,
    viewData?.title,
  ]);

  const {
    isDragging,
    dragIndex,
    dropIndex,
    draggedItem,
    pointerPos,
    grabOffset,
    itemWidth,
    handleCardGrab,
  } = useListReorder<Track>({
    items: currentTracks,
    scrollContainerRef: scrollRef,
    listContainerRef: trackListContainerRef,
    itemHeight: 68,
    onReorder: handleReorderCommit,
    edgeThreshold: 80,
    maxScrollSpeed: 22,
  });

  const isMultiDragging = Boolean(
    isDragging &&
    draggedItem &&
    dragIndex !== null &&
    selection.selectedCount > 1 &&
    selection.isSelected(trackSelectionKey(draggedItem, dragIndex)),
  );

  const [listScrollMargin, setListScrollMargin] = useState(0);
  const listShown =
    currentTracks.length > 0 &&
    !(search.matches && search.matches.length === 0);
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
  }, [listShown, viewData]);

  const rowVirtualizer = useVirtualizer({
    scrollMargin: listScrollMargin,
    count: visibleTracks.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 68,
    overscan: 25,
    getItemKey: (index) =>
      visibleTracks[index]
        ? trackSelectionKey(
            visibleTracks[index].track,
            visibleTracks[index].index,
          )
        : index,
  });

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

  if (!isLoading && loadFailed) {
    return (
      <div className="h-full w-full bg-transparent flex flex-col items-center justify-center gap-[6px] px-[24px] text-center">
        <span className="text-title font-[600] text-text-primary">
          {t(
            isLikesMode ? "playlist.likes_load_failed" : "playlist.load_failed",
          )}
        </span>
        <span className="text-body text-text-secondary">
          {t("playlist.load_failed_desc")}
        </span>
        {isLikesMode ? (
          <Button
            variant="secondary"
            onClick={() => void reloadLikedTracks()}
            className="mt-[10px] !h-[36px] !rounded-[10px] !border-0 px-[16px]"
          >
            {t("offline.try_again")}
          </Button>
        ) : null}
      </div>
    );
  }

  if (!isLoading && !viewData) {
    return (
      <div className="h-full w-full bg-transparent flex items-center justify-center">
        <span className="text-text-secondary">
          {isLikesMode ? t("playlist.likes_empty") : t("playlist.not_found")}
        </span>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      {cover.elements}
      <div className="relative z-1 grid grid-cols-1 w-full h-full min-h-0 overflow-hidden">
        {viewData && (
          <div
            className={`col-start-1 row-start-1 w-full h-full min-h-0 overflow-hidden ${
              swapsInPlace
                ? "relative z-20 transition-opacity duration-[180ms] ease-out"
                : "transition-opacity duration-200 ease-out"
            } ${isReady ? "opacity-100" : "opacity-0 pointer-events-none"}`}
            ref={contentLayerRef}
            onTransitionEnd={(event) => {
              if (
                swapsInPlace &&
                isReady &&
                event.target === event.currentTarget
              )
                setSkeletonExited(true);
            }}
          >
            <div
              ref={scrollRef}
              data-no-window-drag
              {...overlayScrollbar(sortedTracks.length)}
              className="relative z-10 flex flex-col h-full w-full min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain box-border pb-(--page-inset-bottom)"
              style={{ willChange: "scroll-position" }}
            >
              <div className="shrink-0" data-no-window-drag>
                <CoverBanner
                  colorSource={
                    isLikesMode
                      ? likesCover
                      : (viewData.coverUrls[0] ??
                        (viewData.coverUrl || undefined))
                  }
                  artwork={
                    <div
                      className="absolute inset-0"
                      {...(canEdit ? cover.dropProps : {})}
                    >
                      <PlaylistHeroCover
                        urls={viewData.coverUrls}
                        title={viewData.title}
                        likesCover={isLikesMode ? likesCover : undefined}
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={cover.pick}
                          aria-label={t("playlist.cover.change")}
                          className={`absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-[8px] bg-black/50 text-white outline-none transition-opacity duration-200 ease-out hover:opacity-100 focus-visible:opacity-100 ${cover.busy ? "opacity-100" : "opacity-0"}`}
                        >
                          {cover.busy ? (
                            <span
                              aria-hidden
                              className="inline-block h-[22px] w-[22px] rounded-full border-[2px] border-current border-t-transparent animate-spin"
                            />
                          ) : (
                            <>
                              <LuImagePlus size={24} />
                              <span className="text-label font-[500]">
                                {t("playlist.cover.change")}
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  }
                  title={
                    <h1
                      ref={titleRef}
                      className={`${BANNER_TITLE_CLASS} ${
                        canEdit
                          ? "cursor-text outline-none transition-colors"
                          : ""
                      } ${isEditingTitle ? "bg-border-alpha-14 rounded-[4px] -ml-[4px] px-[4px]" : ""}`}
                      contentEditable={canEdit && isEditingTitle}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        if (!isEditingTitle) return;
                        const title = e.currentTarget.textContent?.trim();
                        if (title && decodedId && title !== viewData.title) {
                          void api
                            .updatePlaylist(decodedId, { title })
                            .then(() =>
                              window.dispatchEvent(
                                new Event("library:changed"),
                              ),
                            );
                        }
                        setIsEditingTitle(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                        if (e.key === "Escape") {
                          e.currentTarget.textContent = viewData.title;
                          e.currentTarget.blur();
                          setIsEditingTitle(false);
                        }
                      }}
                      onClick={() => {
                        if (canEdit) setIsEditingTitle(true);
                      }}
                    >
                      {viewData.title}
                    </h1>
                  }
                  byline={
                    isVisitor && playlistDetail ? (
                      <PlaylistByline
                        person={playlistDetail.author ?? playlistDetail.owner}
                      />
                    ) : originalAuthor ? (
                      <PlaylistByline
                        person={originalAuthor}
                        prefix={t("playlist.originally_by")}
                      />
                    ) : undefined
                  }
                  subtitle={
                    isLikesMode ? (
                      likesOwnerName ? (
                        <p className={HERO_SUBTITLE_CLASS}>{likesOwnerName}</p>
                      ) : undefined
                    ) : !canEdit ? (
                      viewData.bio ? (
                        <p className={HERO_SUBTITLE_CLASS}>{viewData.bio}</p>
                      ) : undefined
                    ) : viewData.bio || isEditingDescription ? (
                      <p
                        ref={descriptionRef}
                        className={`${HERO_SUBTITLE_CLASS} cursor-text outline-none transition-colors empty:min-h-[21px] ${
                          isEditingDescription
                            ? "bg-border-alpha-14 rounded-[4px] -ml-[4px] px-[4px]"
                            : ""
                        }`}
                        contentEditable={isEditingDescription}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          if (!isEditingDescription) return;
                          const next =
                            e.currentTarget.textContent?.trim() ?? "";
                          if (decodedId && next !== viewData.bio) {
                            void api
                              .updatePlaylist(decodedId, { description: next })
                              .then(() =>
                                window.dispatchEvent(
                                  new Event("library:changed"),
                                ),
                              );
                          }
                          setIsEditingDescription(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                          if (e.key === "Escape") {
                            e.currentTarget.textContent = viewData.bio;
                            e.currentTarget.blur();
                            setIsEditingDescription(false);
                          }
                        }}
                        onClick={() => setIsEditingDescription(true)}
                      >
                        {viewData.bio}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsEditingDescription(true)}
                        className="cursor-pointer border-0 bg-transparent p-0 text-left text-body font-[400] text-text-tertiary transition-colors hover:text-text-primary"
                      >
                        {t("common.add_description")}
                      </button>
                    )
                  }
                  meta={
                    <HeroMeta
                      items={[
                        viewData.countLabel,
                        (() => {
                          const totalMs =
                            viewData.durationMs ??
                            viewData.tracks.reduce(
                              (acc, t) => acc + (t.durationMs || 0),
                              0,
                            );
                          const totalMins = Math.floor(totalMs / 60000);
                          if (totalMins > 60) {
                            return `${Math.floor(totalMins / 60)} ${t("playlist.hr")} ${totalMins % 60} ${t("playlist.min")}`;
                          }
                          const totalSecs = Math.floor(
                            (totalMs % 60000) / 1000,
                          );
                          return `${totalMins} ${t("playlist.min")} ${totalSecs} ${t("playlist.sec")}`;
                        })(),
                        isLikesMode &&
                          saveLikedEnabled &&
                          viewData.tracks.length > 0 &&
                          t("library.saved_count", {
                            saved: viewData.tracks.filter((track) =>
                              isSavedTrack(track.id),
                            ).length,
                            total: viewData.tracks.length,
                          }),
                      ]}
                    />
                  }
                  actions={
                    <>
                      <Button
                        variant="primary"
                        onClick={handlePlayAll}
                        disabled={currentTracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} px-[22px]`}
                      >
                        <PlayIcon size={16} />
                        <span>{t("common.play_all")}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={handleShufflePlay}
                        disabled={currentTracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
                        title={t("common.shuffle")}
                      >
                        <LuShuffle size={18} />
                      </Button>
                      {isVisitor && (
                        <Button
                          variant="secondary"
                          onClick={handleSaveOrOpen}
                          disabled={isCopying}
                          className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} px-[18px] text-text-primary`}
                        >
                          {savedCopy ? (
                            <LuArrowUpRight size={16} />
                          ) : (
                            <LuPlus size={16} />
                          )}
                          <span className="truncate">{saveLabel}</span>
                        </Button>
                      )}
                    </>
                  }
                  trailingActions={
                    <>
                      <TrackSearchField
                        search={search}
                        totalCount={currentTracks.length}
                        placeholder={t("track_search.placeholder_playlist")}
                        onSubmit={handleSearchSubmit}
                        className={HERO_GLASS_CLASS}
                      />
                      <Button
                        variant="secondary"
                        onClick={handleAddToQueue}
                        disabled={currentTracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} px-[22px] ${
                          // optical centring: with three icon buttons beside it the label reads 1px right
                          !isLikesMode ? "[&>*]:-translate-x-px" : ""
                        }`}
                      >
                        <AnimatePresence mode="wait">
                          {addedToQueue ? (
                            <motion.span
                              key="check"
                              initial={{ opacity: 0, scale: 0.5 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.5 }}
                              transition={{ duration: 0.08 }}
                              className="flex items-center justify-center text-accent-brand-text shrink-0"
                            >
                              <CheckLine size={16} />
                            </motion.span>
                          ) : (
                            <motion.span
                              key="add"
                              initial={{ opacity: 0, scale: 0.5 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.5 }}
                              transition={{ duration: 0.08 }}
                              className="flex items-center justify-center shrink-0"
                            >
                              <AddLine size={16} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <span className="truncate">
                          {t("common.add_to_queue")}
                        </span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={selection.toggleSelectionMode}
                        disabled={currentTracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 ${
                          selection.isSelecting
                            ? "!bg-text-primary !text-bg-canvas"
                            : "text-text-primary"
                        }`}
                        title={t("playlist.selection.toggle")}
                        aria-label={t("playlist.selection.toggle")}
                        aria-pressed={selection.isSelecting}
                      >
                        <CheckCircleLine size={18} />
                      </Button>
                      <TrackSortMenu
                        sort={sort}
                        disabled={currentTracks.length < 2}
                      />
                      {isVisitor && (
                        <Button
                          variant="secondary"
                          onClick={handleShare}
                          className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
                          title={t("common.share")}
                        >
                          <ShareForwardLine size={18} />
                        </Button>
                      )}
                      {canEdit && (
                        <DropdownMenu
                          trigger={
                            <Button
                              variant="secondary"
                              className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
                              title={t("common.more")}
                            >
                              <More1Fill size={20} />
                            </Button>
                          }
                          items={[
                            {
                              id: "rename",
                              icon: <LuPencil size={15} />,
                              label: t("common.rename"),
                              onClick: () => setIsEditingTitle(true),
                            },
                            {
                              id: "change-cover",
                              icon: <LuImagePlus size={15} />,
                              label: t("playlist.cover.change"),
                              onClick: cover.pick,
                            },
                            ...(hasCustomCover
                              ? [
                                  {
                                    id: "remove-cover",
                                    icon: <LuImageOff size={15} />,
                                    label: t("playlist.cover.remove"),
                                    onClick: () => void cover.remove(),
                                  },
                                ]
                              : []),
                            {
                              id: "edit-description",
                              icon: <LuText size={15} />,
                              label: t("common.edit_description"),
                              onClick: () => setIsEditingDescription(true),
                            },
                            {
                              id: "visibility",
                              icon: isPublic ? (
                                <LuLock size={15} />
                              ) : (
                                <LuGlobe size={15} />
                              ),
                              label: t(
                                isPublic
                                  ? "playlist.make_private"
                                  : "playlist.make_public",
                              ),
                              onClick: () => {
                                if (decodedId)
                                  void changeVisibility(decodedId, !isPublic);
                              },
                            },
                            {
                              id: "share",
                              icon: <ShareForwardLine size={15} />,
                              label: t("common.share"),
                              onClick: handleShare,
                            },
                            {
                              id: "delete",
                              icon: <LuTrash2 size={15} />,
                              label: t("common.delete"),
                              danger: true,
                              onClick: () => {
                                if (!decodedId) return;
                                useModalStore.getState().openRemoveFromLibrary({
                                  id: decodedId,
                                  title: viewData.title,
                                  coverUrl: viewData.coverUrl,
                                  type: "playlist",
                                  isOwned: true,
                                });
                              },
                            },
                          ]}
                        />
                      )}
                    </>
                  }
                />
              </div>

              {/* the banner's own 20px is the gap, the same as in the skeleton */}
              <ListPanel className="mt-0">
                {currentTracks.length === 0 ? (
                  <div className="flex min-h-[50vh] flex-col items-center justify-center gap-[12px] text-center">
                    <PlaylistFill size={40} className="text-border-alpha-33" />
                    <div className="flex flex-col gap-[4px]">
                      <p className="m-0 text-title font-[500] text-text-primary">
                        {t("playlist.empty_title")}
                      </p>
                      <p className="m-0 text-body text-text-tertiary">
                        {t("playlist.empty_subtitle")}
                      </p>
                    </div>
                  </div>
                ) : search.matches && search.matches.length === 0 ? (
                  <TrackSearchEmpty
                    query={search.activeQuery}
                    onClear={() => search.setQuery("")}
                  />
                ) : (
                  <div
                    ref={trackListContainerRef}
                    className="relative"
                    style={{
                      height: `${rowVirtualizer.getTotalSize()}px`,
                    }}
                  >
                    {isDragging && dropIndex !== null && (
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: "68px",
                          transform: `translateY(${dropIndex * 68}px)`,
                          transition:
                            "transform 180ms cubic-bezier(0.2, 0, 0, 1)",
                          pointerEvents: "none",
                          zIndex: 0,
                        }}
                        className="px-0 py-[2px]"
                      >
                        <ReorderDropPlaceholder />
                      </div>
                    )}

                    {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                      const entry = visibleTracks[virtualRow.index];
                      if (!entry) return null;
                      const { track, index } = entry;
                      const rowKey = trackSelectionKey(track, index);
                      const isRowSelected = selection.isSelected(rowKey);

                      const isThisDragged =
                        isDragging &&
                        (index === dragIndex ||
                          (isMultiDragging && isRowSelected));

                      let shiftY = 0;
                      if (
                        isDragging &&
                        dragIndex !== null &&
                        dropIndex !== null &&
                        index !== dragIndex &&
                        !isMultiDragging
                      ) {
                        if (dragIndex < dropIndex) {
                          if (index > dragIndex && index <= dropIndex)
                            shiftY = -68;
                        } else if (dragIndex > dropIndex) {
                          if (index >= dropIndex && index < dragIndex)
                            shiftY = 68;
                        }
                      }

                      const canReorder = Boolean(
                        canReorderList && track.playlistItemId,
                      );

                      return (
                        <TrackItem
                          key={rowKey}
                          rowKey={rowKey}
                          rowIndex={virtualRow.index}
                          track={track}
                          playlistId={
                            isLikesMode ? undefined : (decodedId ?? undefined)
                          }
                          editable={canEdit}
                          playlistTitle={viewData.title}
                          playlistCoverUrl={viewData.coverUrl}
                          allTracks={sortedTracks}
                          showReorderHandle={canReorder}
                          highlight={search.activeQuery || undefined}
                          selectionMode={selection.isSelecting}
                          selected={isRowSelected}
                          onToggleSelect={handleToggleSelectRow}
                          onGrabStart={
                            canReorder && !isDragging
                              ? (e) => handleCardGrab(index, track, e)
                              : undefined
                          }
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            height: `${virtualRow.size}px`,
                            transform: `translateY(${virtualRow.start - listScrollMargin + shiftY}px)`,
                            transition: isDragging
                              ? "transform 180ms cubic-bezier(0.2, 0, 0, 1)"
                              : undefined,
                            opacity: isThisDragged ? 0 : 1,
                            zIndex: 1,
                          }}
                        />
                      );
                    })}
                  </div>
                )}

                {isDragging && draggedItem && (
                  <FloatingDragCard
                    x={pointerPos.x}
                    y={pointerPos.y}
                    offsetX={grabOffset.x}
                    offsetY={grabOffset.y}
                    width={itemWidth}
                  >
                    <div className="relative">
                      <SongCardWithMenu
                        id={draggedItem.id}
                        title={draggedItem.title}
                        artists={draggedItem.artists}
                        artistId={draggedItem.artistId}
                        artistList={draggedItem.artistList}
                        coverUrl={draggedItem.coverUrl || viewData.coverUrl}
                        playlistId={
                          canEdit ? (decodedId ?? undefined) : undefined
                        }
                        playlistItemId={draggedItem.playlistItemId}
                        playlistTitle={viewData.title}
                        duration={
                          draggedItem.durationMs
                            ? `${Math.floor(draggedItem.durationMs / 60000)}:${String(
                                Math.floor(
                                  (draggedItem.durationMs % 60000) / 1000,
                                ),
                              ).padStart(2, "0")}`
                            : undefined
                        }
                        durationMs={draggedItem.durationMs}
                        explicit={draggedItem.explicit}
                        className="bg-transparent"
                      />
                      {isMultiDragging && (
                        <span className="pointer-events-none absolute -top-[8px] -right-[8px] inline-flex h-[24px] min-w-[24px] items-center justify-center rounded-full bg-text-primary px-[8px] text-[12px] font-[600] text-bg-canvas shadow-md tabular-nums">
                          {selection.selectedCount}
                        </span>
                      )}
                    </div>
                  </FloatingDragCard>
                )}
              </ListPanel>

              <SelectionActionBar
                visible={selection.isSelecting}
                selectedCount={selection.selectedCount}
                totalCount={visibleTracks.length}
                busy={reorderingBusy}
                progressLabel={reorderProgressLabel}
                canReorder={canReorderList}
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                onSelectAll={selection.selectAll}
                onClear={selection.clear}
                onMoveTop={() => handleMoveSelected("top")}
                onMoveUp={() => handleMoveSelected("up")}
                onMoveDown={() => handleMoveSelected("down")}
                onMoveBottom={() => handleMoveSelected("bottom")}
                onAddToQueue={handleAddSelectedToQueue}
                onAddToPlaylist={handleAddSelectedToPlaylist}
                onRemove={canEdit ? handleRemoveSelected : undefined}
              />
            </div>
          </div>
        )}

        {!skeletonExited && (
          <div
            className={`col-start-1 row-start-1 w-full h-full overflow-hidden pointer-events-none ${
              swapsInPlace
                ? "z-0"
                : `z-10 transition-opacity duration-200 ease-out ${
                    isReady ? "opacity-0" : "opacity-100"
                  }`
            }`}
            onTransitionEnd={(event) => {
              if (event.target === event.currentTarget) setSkeletonExited(true);
            }}
          >
            <PlaylistPageSkeleton
              colorSource={isLikesMode ? likesCover : preview?.coverUrls[0]}
              artwork={
                preview ? (
                  <PlaylistHeroCover
                    urls={preview.coverUrls}
                    title={preview.title}
                    likesCover={isLikesMode ? likesCover : undefined}
                  />
                ) : undefined
              }
              title={preview?.title}
              subtitle={preview?.subtitle}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function LibraryPlaylistPage() {
  return (
    <Suspense fallback={<PlaylistPageSkeleton />}>
      <LibraryPlaylistContent />
    </Suspense>
  );
}
