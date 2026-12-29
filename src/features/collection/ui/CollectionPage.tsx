import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { isUserPlaylistId } from "@/shared/contracts";
import { isPersonalYoutubeSystemPlaylist } from "@/shared/youtube";
import PlayIcon from "@/shared/ui/PlayIcon";
import {
  useCallback,
  useEffect,
  useState,
  useMemo,
  useRef,
  Suspense,
} from "react";
import CollectionPageSkeleton from "./CollectionPageSkeleton";
import {
  AddLine,
  NewFolderLine,
  FolderCheckFill,
  ShareForwardLine,
  CheckLine,
  More1Fill,
  PlaylistLine,
  Refresh1Line,
} from "@mingcute/react";
import { LuShuffle } from "react-icons/lu";
import Button from "@/shared/ui/Button";
import SongCardWithMenu from "@/features/player/ui/SongCardWithMenu";
import CoverImage from "@/features/covers/ui/CoverImage";
import { preloadCoverArt } from "@/features/covers/lib/coverArt";
import {
  DiscoverCover,
  isDiscoverPlaylistId,
  nextSeedIdForDiscover,
} from "@/features/discover";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { playerEngine } from "@/features/player";
import { ArtistAvatar } from "@/features/artist";
import { AnimatePresence, motion } from "framer-motion";
import {
  useToast,
  CoverBanner,
  BANNER_TITLE_CLASS,
  DropdownMenu,
  HERO_SUBTITLE_CLASS,
  HeroSubtitle,
  HeroMeta,
  HERO_BUTTON_CLASS,
  HERO_GLASS_BUTTON_CLASS,
  HERO_GLASS_CLASS,
  ListPanel,
  overlayScrollbar,
} from "@/shared/ui";
import type { Track } from "@/shared/types";
import { useTranslation } from "@/languages";
import { useModalStore } from "@/features/library";
import { openShare } from "@/features/share/store/shareStore";
import { useExternalItems } from "@/features/library/hooks";
import { useCollection } from "../hooks/useCollection";
import {
  collectionPath,
  collectionPreviewState,
  readCollectionPreview,
} from "../lib/collectionPreview";
import {
  useTrackSearch,
  TrackSearchField,
  TrackSearchEmpty,
} from "@/features/library/ui/TrackSearch";
import { useTrackSort, TrackSortMenu } from "@/features/library/ui/TrackSort";

const NO_TRACKS: Track[] = [];

function CollectionContent() {
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get("type");
  const type = typeParam === "playlist" ? "playlist" : "album";
  const id = searchParams.get("id");
  const { t } = useTranslation();
  const navigate = useStableNavigate();

  const location = useLocation();
  const preview = readCollectionPreview(location.state);
  const { data, loading } = useCollection(type, id);
  // the album's own artist is the most common credit; tracks with exactly that
  // credit get the compact row, features keep the two-line row with artists
  const albumArtists = useMemo(() => {
    if (type === "playlist" || !data || data.tracks.length === 0) return null;
    const counts = new Map<string, number>();
    for (const track of data.tracks) {
      counts.set(track.artists, (counts.get(track.artists) ?? 0) + 1);
    }
    let best: string | null = null;
    let bestCount = 0;
    for (const [name, count] of counts) {
      if (count > bestCount) {
        best = name;
        bestCount = count;
      }
    }
    return best;
  }, [type, data]);
  const entityType = type === "playlist" ? "playlist" : "album";
  const decodedId = id ? decodeURIComponent(id) : "";
  const isDailyMix = Boolean(
    data?.isDailyMix ||
    (type === "playlist" &&
      (decodedId.startsWith("daily-mix") ||
        decodedId.startsWith("mix-") ||
        decodedId.startsWith("daily_mix") ||
        (id && (id.startsWith("daily-mix") || id.startsWith("mix-"))))),
  );
  const isDiscoverPlaylist = Boolean(
    data?.isGeneratedMix ||
    (type === "playlist" && isDiscoverPlaylistId(decodedId)),
  );
  const isGeneratedPlaylist = isDailyMix || isDiscoverPlaylist;

  const handleRegenerateMix = useCallback(() => {
    if (!decodedId || !data) return;
    const nextId = nextSeedIdForDiscover(decodedId);
    if (!nextId) return;
    navigate(
      collectionPath("playlist", nextId),
      collectionPreviewState({
        title: data.title,
        subtitle: data.description || data.author,
      }),
    );
  }, [data, decodedId, navigate]);

  const { data: savedAlbums } = useExternalItems("album");
  const { data: savedPlaylists } = useExternalItems("playlist");
  const inLibrary =
    entityType === "album"
      ? savedAlbums.some((album) => album.id === decodedId)
      : savedPlaylists.some((playlist) => playlist.id === decodedId);

  const isPersonalYoutube =
    entityType === "playlist" && isPersonalYoutubeSystemPlaylist(decodedId);
  const canSaveToLibrary = !isPersonalYoutube || inLibrary;

  const [imagesLoaded, setImagesLoaded] = useState(() => !loading && !!data);
  const [skeletonExited, setSkeletonExited] = useState(
    () => !loading && !!data,
  );

  const urlsToPreload = useMemo(() => {
    if (!data) return [];
    const urls = new Set<string>();
    if (data.coverUrl) urls.add(data.coverUrl);
    return Array.from(urls);
  }, [data]);

  useEffect(() => {
    if (loading || !data) {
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
  }, [loading, data, urlsToPreload]);

  const isReady = !loading && !!data && imagesLoaded;
  const contentLayerRef = useRef<HTMLDivElement>(null);
  const swapsInPlace = Boolean(preview?.title);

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

  const playbackContext = id
    ? `${entityType}:${decodedId}`
    : data?.title || null;

  const sort = useTrackSort(data?.tracks ?? NO_TRACKS, `${type}:${decodedId}`);
  const sortedTracks = sort.sorted;
  const search = useTrackSearch(sortedTracks, `${type}:${decodedId}`);
  const visibleTracks = useMemo(
    () =>
      search.matches ?? sortedTracks.map((track, index) => ({ track, index })),
    [search.matches, sortedTracks],
  );
  // album track numbers follow the release order, whatever the sort
  const trackNumberById = useMemo(() => {
    const map = new Map<string, number>();
    (data?.tracks ?? NO_TRACKS).forEach((track, index) =>
      map.set(track.id, index + 1),
    );
    return map;
  }, [data?.tracks]);

  const handleSearchSubmit = useCallback(() => {
    const first = search.matches?.[0];
    if (!data || !first) return;
    playerEngine.playTrack(
      first.track,
      sortedTracks,
      playbackContext,
      data.coverUrl,
    );
  }, [search.matches, data, sortedTracks, playbackContext]);

  const { toast } = useToast();
  const [addedToQueue, setAddedToQueue] = useState(false);

  const handlePlayAll = () => {
    if (!data || sortedTracks.length === 0) return;
    const [first] = sortedTracks;
    playerEngine.clearQueue();
    playerEngine.playTrack(first, sortedTracks, playbackContext, data.coverUrl);
  };

  const handleShufflePlay = useCallback(() => {
    if (!data || data.tracks.length === 0) return;
    playerEngine.clearQueue();
    void playerEngine.playShuffled(data.tracks, playbackContext, data.coverUrl);
  }, [data, playbackContext]);

  const handleAddToQueue = useCallback(() => {
    if (!data || sortedTracks.length === 0) return;
    for (const track of sortedTracks) {
      playerEngine.addToQueue(track);
    }
    toast(t("collection.added_to_queue"), "info", {
      description: data.title || undefined,
    });
    setAddedToQueue(true);
    const timer = setTimeout(() => {
      setAddedToQueue(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [data, sortedTracks, toast, t]);

  const handleSaveToLibrary = () => {
    if (!data || !id) return;
    const decoded = decodeURIComponent(id);
    if (inLibrary) {
      useModalStore.getState().openRemoveFromLibrary({
        id: decoded,
        title: data.title,
        coverUrl: data.coverUrl,
        type: entityType,
        isOwned: false,
      });
    } else {
      useModalStore.getState().openAddToLibrary({
        id: decoded,
        title: data.title,
        coverUrl: data.coverUrl,
        type: entityType,
        subtitle:
          data.author ?? data.artists?.map((artist) => artist.name).join(", "),
        totalTracks: entityType === "playlist" ? data.tracks.length : undefined,
      });
    }
  };

  const handleAddToPlaylist = () => {
    if (!data || data.tracks.length === 0) return;
    useModalStore.getState().openAddAlbumToPlaylist({
      id: decodedId,
      title: data.title,
      artists:
        data.author ??
        data.artists?.map((artist) => artist.name).join(", ") ??
        "",
      coverUrl: data.coverUrl,
      trackIds: [...new Set(data.tracks.map((track) => track.id))],
    });
  };

  const handleShare = () => {
    if (!decodedId) return;
    openShare({
      kind: entityType,
      itemId: decodedId,
      title: data?.title ?? "",
      subtitle:
        data?.author ?? data?.artists?.map((artist) => artist.name).join(", "),
      artworkUrl: data?.coverUrl,
    });
  };

  const scrollRef = useRef<HTMLDivElement>(null);

  // results start at the top, not wherever the full list was scrolled to
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [search.activeQuery, sort.option]);

  if (!loading && !data) {
    return (
      <div className="h-full w-full bg-transparent flex items-center justify-center">
        <span className="text-text-secondary">{t("collection.not_found")}</span>
      </div>
    );
  }

  const isAlbum = type !== "playlist";

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      <div className="relative z-1 grid grid-cols-1 w-full h-full min-h-0 overflow-hidden">
        {data && (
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
                  colorSource={data.coverUrl}
                  artwork={
                    data.discoverMeta ? (
                      <DiscoverCover
                        meta={data.discoverMeta}
                        coverUrl={data.coverUrl || undefined}
                        className="h-full w-full rounded-none"
                      />
                    ) : data.coverUrl ? (
                      <CoverImage
                        src={data.coverUrl}
                        alt={data.title}
                        fill
                        sizes="280px"
                        className="object-cover object-center"
                        draggable={false}
                      />
                    ) : undefined
                  }
                  title={<h1 className={BANNER_TITLE_CLASS}>{data.title}</h1>}
                  subtitle={
                    data.artists && data.artists.length > 0 ? (
                      <p
                        className={`${HERO_SUBTITLE_CLASS} flex items-center gap-x-[4px] overflow-hidden whitespace-nowrap`}
                      >
                        <ArtistAvatar
                          artistList={data.artists.map((artist) => ({
                            id: artist.id ?? undefined,
                            name: artist.name,
                          }))}
                          size={20}
                          className="mr-[4px]"
                        />
                        {data.artists.map((artist, i) => (
                          <span
                            key={artist.id || i}
                            className="inline-flex items-center"
                          >
                            {artist.id ? (
                              <Link
                                to={`/artist?id=${encodeURIComponent(artist.id)}`}
                                className="text-text-secondary hover:text-text-primary transition-colors no-underline"
                              >
                                {artist.name}
                              </Link>
                            ) : (
                              <span>{artist.name}</span>
                            )}
                            {i < data.artists!.length - 1 && (
                              <span className="text-text-tertiary ml-[2px]">
                                ,
                              </span>
                            )}
                          </span>
                        ))}
                      </p>
                    ) : data.author ? (
                      <p className={HERO_SUBTITLE_CLASS}>{data.author}</p>
                    ) : data.description ? (
                      <HeroSubtitle text={data.description} />
                    ) : undefined
                  }
                  meta={
                    <HeroMeta
                      items={[
                        data.year,
                        `${data.tracks.length} ${t("collection.tracks_count")}`,
                        (() => {
                          const totalMs = data.tracks.reduce(
                            (acc, t) => acc + (t.durationMs || 0),
                            0,
                          );
                          const totalMins = Math.floor(totalMs / 60000);
                          if (totalMins > 60) {
                            return `${Math.floor(totalMins / 60)} ${t("collection.hr")} ${totalMins % 60} ${t("collection.min")}`;
                          }
                          const totalSecs = Math.floor(
                            (totalMs % 60000) / 1000,
                          );
                          return `${totalMins} ${t("collection.min")} ${totalSecs} ${t("collection.sec")}`;
                        })(),
                      ]}
                    />
                  }
                  actions={
                    <>
                      <Button
                        variant="primary"
                        onClick={handlePlayAll}
                        disabled={!data || data.tracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} px-[22px]`}
                      >
                        <PlayIcon size={16} />
                        <span>{t("common.play_all")}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={handleShufflePlay}
                        disabled={!data || data.tracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
                        title={t("common.shuffle")}
                      >
                        <LuShuffle size={18} />
                      </Button>
                      {data.canRegenerate && (
                        <Button
                          variant="secondary"
                          onClick={handleRegenerateMix}
                          className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} px-[18px] text-text-primary`}
                          title={t("discover.new_mix") || "New mix"}
                        >
                          <Refresh1Line size={16} />
                          <span>{t("discover.new_mix") || "New mix"}</span>
                        </Button>
                      )}
                    </>
                  }
                  trailingActions={
                    <>
                      <TrackSearchField
                        search={search}
                        totalCount={data.tracks.length}
                        placeholder={t(
                          isAlbum
                            ? "track_search.placeholder_album"
                            : "track_search.placeholder_playlist",
                        )}
                        onSubmit={handleSearchSubmit}
                        className={HERO_GLASS_CLASS}
                      />
                      <Button
                        variant="secondary"
                        onClick={handleAddToQueue}
                        disabled={!data || data.tracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} px-[22px] ${
                          // optical centring: with three icon buttons beside it the label reads 1px right
                          !isGeneratedPlaylist ? "[&>*]:-translate-x-px" : ""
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
                        disabled={!data || data.tracks.length < 2}
                      />
                      {!isGeneratedPlaylist &&
                        (canSaveToLibrary || !isPersonalYoutube) && (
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
                              ...(canSaveToLibrary
                                ? [
                                    {
                                      id: "library",
                                      icon: inLibrary ? (
                                        <FolderCheckFill size={16} />
                                      ) : (
                                        <NewFolderLine size={16} />
                                      ),
                                      label: inLibrary
                                        ? t("common.remove_from_library")
                                        : t("common.save_to_library"),
                                      onClick: handleSaveToLibrary,
                                    },
                                  ]
                                : []),
                              ...(isAlbum && data.tracks.length > 0
                                ? [
                                    {
                                      id: "add-to-playlist",
                                      icon: <PlaylistLine size={16} />,
                                      label: t("common.add_album_to_playlist"),
                                      onClick: handleAddToPlaylist,
                                    },
                                  ]
                                : []),
                              ...(!isPersonalYoutube
                                ? [
                                    {
                                      id: "share",
                                      icon: <ShareForwardLine size={16} />,
                                      label: t("common.share"),
                                      onClick: handleShare,
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        )}
                    </>
                  }
                />
              </div>

              {/* the banner's own 20px is the gap, the same as in the skeleton */}
              <ListPanel className="mt-0">
                <section>
                  {search.matches && search.matches.length === 0 ? (
                    <TrackSearchEmpty
                      query={search.activeQuery}
                      onClear={() => search.setQuery("")}
                    />
                  ) : (
                    <div className="flex flex-col">
                      {visibleTracks.map(({ track, index }) => (
                        <SongCardWithMenu
                          key={track.id}
                          id={track.id}
                          title={track.title}
                          artists={track.artists}
                          artistId={track.artistId}
                          artistList={track.artistList}
                          coverUrl={track.coverUrl || data.coverUrl}
                          highlight={search.activeQuery || undefined}
                          trackNumber={
                            isAlbum
                              ? (trackNumberById.get(track.id) ?? index + 1)
                              : undefined
                          }
                          duration={
                            track.durationMs
                              ? `${Math.floor(track.durationMs / 60000)}:${Math.floor(
                                  (track.durationMs % 60000) / 1000,
                                )
                                  .toString()
                                  .padStart(2, "0")}`
                              : undefined
                          }
                          durationMs={track.durationMs}
                          explicit={track.explicit}
                          unavailable={track.unavailable}
                          unavailableReason={track.unavailableReason}
                          hideArtists={
                            albumArtists !== null &&
                            track.artists === albumArtists
                          }
                          onPlay={() =>
                            playerEngine.playTrack(
                              track,
                              sortedTracks,
                              playbackContext,
                              data.coverUrl,
                            )
                          }
                        />
                      ))}
                    </div>
                  )}
                </section>
              </ListPanel>
            </div>
          </div>
        )}

        {/* Direct Crossfade Skeleton Layer */}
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
            <CollectionPageSkeleton isAlbum={isAlbum} preview={preview} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function CollectionPage() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id") ?? "";
  if (searchParams.get("type") === "playlist" && isUserPlaylistId(id)) {
    return (
      <Navigate to={`/library/playlist?id=${encodeURIComponent(id)}`} replace />
    );
  }
  return (
    <Suspense fallback={<CollectionPageSkeleton />}>
      <CollectionContent />
    </Suspense>
  );
}
