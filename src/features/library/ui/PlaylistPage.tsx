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
import { isLocalTrackId } from "@/shared/media/local";
import { useAuthStore } from "@/features/auth";
import { userDisplayName } from "@/entities/user";
import {
  AddLine,
  AlertFill,
  FolderOpenLine,
  More1Fill,
  PlaylistFill,
  CheckLine,
  Refresh1Line,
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
  useReorderPlaylistTracks,
  reloadLikedTracks,
  usePlaylistVisibility,
  useCopyPlaylist,
} from "../hooks";
import {
  buildPlaylistOrderKeys,
  isLocalPlaylistItemId,
  useMixedPlaylistsStore,
} from "../local/store/mixedPlaylistsStore";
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
  onLocateFile?: (track: Track) => void;
}

const TrackItem = memo(function TrackItem({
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
  onLocateFile,
}: TrackItemProps) {
  const isCurrent = usePlayerStore(
    (state) => state.currentTrack?.id === track.id,
  );
  const handlePlay = useCallback(() => {
    if (typeof window !== "undefined" && window.__linerWasDragging) return;
    const context = playlistId ? `playlist:${playlistId}` : playlistTitle;
    playerEngine.playTrack(track, allTracks, context, playlistCoverUrl);
  }, [track, allTracks, playlistId, playlistTitle, playlistCoverUrl]);

  const handleLocate = useMemo(
    () =>
      onLocateFile && isLocalTrackId(track.id)
        ? () => onLocateFile(track)
        : undefined,
    [onLocateFile, track],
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
        localMissing={track.localMissing}
        onLocateFile={handleLocate}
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
  const [importingLocal, setImportingLocal] = useState(false);
  const reorderTracks = useReorderPlaylistTracks();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const descriptionRef = useRef<HTMLParagraphElement>(null);

  const mixedOverlay = useMixedPlaylistsStore((state) =>
    decodedId && !isLikesMode ? state.overlays[decodedId] : undefined,
  );
  const mixedUpdatedAt = mixedOverlay?.updatedAt ?? 0;

  useEffect(() => {
    if (!decodedId || isLikesMode) return;
    void useMixedPlaylistsStore.getState().refreshPlaylist(decodedId);
  }, [decodedId, isLikesMode]);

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

  useEffect(() => {
    setOptimisticTracks(null);
  }, [viewData?.revision, mixedUpdatedAt, decodedId]);

  const currentTracks = useMemo(() => {
    return optimisticTracks ?? viewData?.tracks ?? [];
  }, [optimisticTracks, viewData?.tracks]);

  const localTrackCount = useMemo(
    () => currentTracks.filter((tr) => isLocalTrackId(tr.id)).length,
    [currentTracks],
  );
  const missingLocalTracks = useMemo(
    () =>
      currentTracks.filter((tr) => isLocalTrackId(tr.id) && tr.localMissing),
    [currentTracks],
  );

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

  const handleAddLocalFiles = useCallback(async () => {
    if (!decodedId || !canEdit || importingLocal) return;
    setImportingLocal(true);
    try {
      const result = await useMixedPlaylistsStore
        .getState()
        .pickFiles(decodedId);
      if (!result) return;
      if (result.added.length > 0) {
        toast(
          t("playlist.local.imported_to_playlist", {
            count: result.added.length,
          }),
          "checkmark",
          {
            description:
              result.duplicates > 0
                ? t("library.local.skipped_duplicates", {
                    count: result.duplicates,
                  })
                : viewData?.title || undefined,
          },
        );
      } else if (result.duplicates > 0 && result.failed.length === 0) {
        toast(t("library.local.already_added"), "info");
      }
      if (result.failed.length > 0) {
        toast(
          t("library.local.import_failed", { count: result.failed.length }),
          "error",
          { description: result.failed.slice(0, 3).join(", ") },
        );
      }
    } finally {
      setImportingLocal(false);
    }
  }, [canEdit, decodedId, importingLocal, t, toast, viewData?.title]);

  const handleLocateLocalFile = useCallback(
    async (track: Track) => {
      if (!decodedId || !canEdit) return;
      const itemId = track.localItemId ?? track.playlistItemId;
      if (!itemId) return;
      const updated = await useMixedPlaylistsStore
        .getState()
        .relinkPick(decodedId, itemId, track.title);
      if (updated) {
        const linkedItem = updated.localItems.find((i) => i.itemId === itemId);
        toast(t("playlist.local.relinked"), "checkmark", {
          description: linkedItem?.title || track.title,
        });
      }
    },
    [canEdit, decodedId, t, toast],
  );

  const handleRefreshMissing = useCallback(async () => {
    if (!decodedId || !canEdit) return;
    await useMixedPlaylistsStore.getState().refreshPlaylist(decodedId);
    toast(t("playlist.local.rechecked"), "info");
  }, [canEdit, decodedId, t, toast]);

  const handleReorderCommit = useCallback(
    (fromIndex: number, toIndex: number, movingTrack: Track) => {
      if (!decodedId || !viewData || !canEdit) return;
      if (
        fromIndex === toIndex ||
        (!movingTrack.playlistItemId && !movingTrack.localItemId)
      ) {
        return;
      }

      const nextList = [...currentTracks];
      const [item] = nextList.splice(fromIndex, 1);
      nextList.splice(toIndex, 0, item);

      setOptimisticTracks(nextList);

      const isMovingLocal =
        isLocalTrackId(movingTrack.id) ||
        isLocalPlaylistItemId(movingTrack.playlistItemId);
      const hasLocal = nextList.some(
        (tr) =>
          isLocalTrackId(tr.id) || isLocalPlaylistItemId(tr.playlistItemId),
      );
      if (hasLocal) {
        void useMixedPlaylistsStore
          .getState()
          .setOrder(decodedId, buildPlaylistOrderKeys(nextList));
      }

      if (isMovingLocal || !movingTrack.playlistItemId) return;

      const onlineItemIds = (list: Track[]) =>
        list
          .filter(
            (tr) =>
              !isLocalTrackId(tr.id) &&
              !isLocalPlaylistItemId(tr.playlistItemId) &&
              Boolean(tr.playlistItemId),
          )
          .map((tr) => tr.playlistItemId!);
      const prevOnline = onlineItemIds(currentTracks);
      const nextOnline = onlineItemIds(nextList);
      const onlineOrderChanged = prevOnline.some(
        (itemId, idx) => nextOnline[idx] !== itemId,
      );
      if (!onlineOrderChanged) return;

      const nextOnlineItem = nextList
        .slice(toIndex + 1)
        .find(
          (tr) =>
            !isLocalTrackId(tr.id) &&
            !isLocalPlaylistItemId(tr.playlistItemId) &&
            Boolean(tr.playlistItemId),
        );
      reorderTracks.mutate({
        playlistId: decodedId,
        itemId: movingTrack.playlistItemId,
        beforeItemId: nextOnlineItem?.playlistItemId ?? null,
        revision: viewData.revision,
      });
    },
    [currentTracks, decodedId, canEdit, reorderTracks, viewData],
  );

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
  }, [listShown, viewData, missingLocalTracks.length]);

  const rowVirtualizer = useVirtualizer({
    scrollMargin: listScrollMargin,
    count: visibleTracks.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 68,
    overscan: 25,
    getItemKey: (index) =>
      visibleTracks[index]?.track.playlistItemId ??
      visibleTracks[index]?.track.localItemId ??
      visibleTracks[index]?.track.id ??
      index,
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

  const canImportLocal = Boolean(canEdit && decodedId && window.linerElectron);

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
                        !isLikesMode &&
                          localTrackCount > 0 &&
                          t("playlist.local.local_count", {
                            count: localTrackCount,
                          }),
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
                      {canImportLocal && (
                        <Button
                          variant="secondary"
                          onClick={() => void handleAddLocalFiles()}
                          disabled={importingLocal}
                          className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} px-[16px] text-text-primary`}
                          title={t("playlist.local.add_mp3")}
                        >
                          <FolderOpenLine size={17} />
                          <span className="truncate">
                            {t("playlist.local.add_mp3")}
                          </span>
                        </Button>
                      )}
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
                            ...(canImportLocal
                              ? [
                                  {
                                    id: "add-local-mp3",
                                    icon: <FolderOpenLine size={15} />,
                                    label: t("playlist.local.add_mp3"),
                                    onClick: () => void handleAddLocalFiles(),
                                  },
                                ]
                              : []),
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
                {missingLocalTracks.length > 0 && canEdit && (
                  <div className="mb-[12px] flex flex-wrap items-center justify-between gap-[10px] rounded-item border border-amber-500/25 bg-amber-500/10 px-[14px] py-[10px]">
                    <div className="flex min-w-0 items-center gap-[10px]">
                      <AlertFill
                        size={18}
                        className="shrink-0 text-amber-400"
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="text-body font-[500] text-text-primary">
                          {t("playlist.local.missing_banner_title", {
                            count: missingLocalTracks.length,
                          })}
                        </span>
                        <span className="text-caption text-text-secondary">
                          {t("playlist.local.missing_banner_desc")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-[8px]">
                      <Button
                        variant="secondary"
                        onClick={() =>
                          void handleLocateLocalFile(missingLocalTracks[0])
                        }
                        className="!h-[32px] !rounded-control px-[12px] text-caption"
                      >
                        <FolderOpenLine size={14} />
                        <span>{t("playlist.local.locate_button")}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => void handleRefreshMissing()}
                        className="!h-[32px] !rounded-control px-[10px] text-caption"
                        title={t("playlist.local.recheck")}
                      >
                        <Refresh1Line size={14} />
                      </Button>
                    </div>
                  </div>
                )}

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
                    {canImportLocal && (
                      <Button
                        variant="secondary"
                        onClick={() => void handleAddLocalFiles()}
                        disabled={importingLocal}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} mt-[6px] px-[18px] text-text-primary`}
                      >
                        <FolderOpenLine size={16} />
                        <span>{t("playlist.local.add_mp3")}</span>
                      </Button>
                    )}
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
                      // original position; equals the row index whenever not filtering
                      const { track, index } = entry;

                      const isThisDragged = isDragging && index === dragIndex;

                      let shiftY = 0;
                      if (
                        isDragging &&
                        dragIndex !== null &&
                        dropIndex !== null &&
                        index !== dragIndex
                      ) {
                        if (dragIndex < dropIndex) {
                          if (index > dragIndex && index <= dropIndex)
                            shiftY = -68;
                        } else if (dragIndex > dropIndex) {
                          if (index >= dropIndex && index < dragIndex)
                            shiftY = 68;
                        }
                      }

                      // reordering a filtered view would be ambiguous, so it waits for the full list
                      const canReorder = Boolean(
                        canEdit &&
                        decodedId &&
                        (track.playlistItemId || track.localItemId) &&
                        !isFiltering &&
                        !isSorted,
                      );

                      return (
                        <TrackItem
                          key={
                            track.playlistItemId ??
                            track.localItemId ??
                            `${track.id}-${index}`
                          }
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
                          onLocateFile={
                            canEdit ? handleLocateLocalFile : undefined
                          }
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
                      track={draggedItem}
                      localMissing={draggedItem.localMissing}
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
                  </FloatingDragCard>
                )}
              </ListPanel>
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
