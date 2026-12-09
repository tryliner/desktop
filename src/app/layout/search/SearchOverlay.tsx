import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Search3Line,
  CloseCircleFill,
  GridFill,
  Music2Fill,
  User2Fill,
  Group2Fill,
  AlbumFill,
  PlaylistFill,
} from "@mingcute/react";
import {
  collectionPath,
  collectionPreviewState,
} from "@/features/collection/lib/collectionPreview";
import { openRelease } from "@/features/collection/lib/openRelease";
import { requestOpenProfile } from "@/shared/utils/openProfile";
import { playerEngine } from "@/features/player";
import { useModalStore } from "@/features/library";
import SearchResultsList from "@/features/search/ui/SearchResultsList";
import { SearchHistoryList, useSearchHistoryStore } from "@/features/search";
import { useTranslation } from "@/languages";
import { SHELL_EDGE_GAP } from "../layoutMetrics";
import {
  SEARCH_CONTENT_IN,
  SEARCH_CONTENT_OUT,
  SEARCH_ISLAND_FROM_BAR,
  SEARCH_POPUP_LEFT,
  SEARCH_POPUP_SPRING,
  SEARCH_POPUP_TOP,
  SEARCH_QUERY_CACHE_TTL_MS,
} from "./searchMotion";
import { SearchIsland } from "./SearchIsland";
import {
  SEARCH_FILTER_KEYS,
  useGlobalSearch,
  type SearchFilterKey,
} from "./useGlobalSearch";

interface SearchOverlayProps {
  appFrameRef: RefObject<HTMLDivElement | null>;
  sidebarRef: RefObject<HTMLDivElement | null>;
  popupRef: RefObject<HTMLDivElement | null>;
}

export function SearchOverlay({
  appFrameRef,
  sidebarRef,
  popupRef,
}: SearchOverlayProps) {
  const location = useLocation();
  const { pathname, search } = location;
  const navigate = useNavigate();
  const { t } = useTranslation();
  const searchOpen = useModalStore((state) => state.searchOpen);
  const closeSearch = useModalStore((state) => state.closeSearch);
  const [searchQuery, setSearchQuery] = useState("");
  const addHistoryItem = useSearchHistoryStore((state) => state.addItem);
  const historyItems = useSearchHistoryStore((state) => state.items);
  const prevLocationRef = useRef(pathname + search);
  const searchScrollRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchScrollMask, setSearchScrollMask] = useState(
    "linear-gradient(to bottom, black 0%, black 100%)",
  );
  const {
    activeFilter,
    setActiveFilter,
    isArtistSearchFilter,
    isPlaylistSearchFilter,
    isUserSearchFilter,
    searchResults,
    searchLoading,
    isSearchEmpty,
    runSearchNow,
    partialWarning,
  } = useGlobalSearch(searchQuery, searchOpen);
  const hasSearchQuery = searchQuery.trim().length > 0;
  const filterLabels: Record<SearchFilterKey, string> = {
    all: t("common.all"),
    tracks: t("common.songs"),
    artists: t("common.artists"),
    albums: t("common.albums"),
    playlists: t("common.playlists"),
    users: t("common.users"),
  };

  useEffect(() => {
    if (prevLocationRef.current !== pathname + search) {
      prevLocationRef.current = pathname + search;
      if (searchOpen && searchQuery.trim().length === 0) {
        closeSearch();
      }
    }
  }, [pathname, search, searchOpen, searchQuery, closeSearch]);

  const updateSearchMask = useCallback(() => {
    const el = searchScrollRef.current;
    if (!el) return;
    const { scrollTop, clientHeight, scrollHeight } = el;
    const showTop = scrollTop > 1;
    const showBottom = scrollTop + clientHeight < scrollHeight - 1;

    let stops = "";
    if (showTop) stops += "transparent 0%, black 7%, ";
    else stops += "black 0%, black 7%, ";
    if (showBottom) stops += "black 93%, transparent 100%";
    else stops += "black 93%, black 100%";

    setSearchScrollMask(`linear-gradient(to bottom, ${stops})`);
  }, []);

  useEffect(() => {
    if (!searchOpen) {
      const timeoutId = setTimeout(() => {
        setSearchQuery("");
      }, SEARCH_QUERY_CACHE_TTL_MS);
      return () => clearTimeout(timeoutId);
    }
    const id = requestAnimationFrame(updateSearchMask);
    requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [searchOpen, updateSearchMask]);

  const reduceMotion = useReducedMotion();
  const [searchBarGrown, setSearchBarGrown] = useState(false);
  const searchMorphFromRef = useRef({ left: 0, top: 0, width: 0, height: 0 });
  const searchWasOpenRef = useRef(false);
  if (searchOpen && !searchWasOpenRef.current) {
    const frame = appFrameRef.current?.getBoundingClientRect();
    const trigger = sidebarRef.current
      ?.querySelector("[data-search-trigger]")
      ?.getBoundingClientRect();
    if (frame && trigger) {
      const wrapperWidth = frame.width - SEARCH_POPUP_LEFT - SHELL_EDGE_GAP;
      const barWidth = Math.min(660, window.innerWidth - 72);
      const barLeft = SEARCH_POPUP_LEFT + (wrapperWidth - barWidth) / 2;
      const barTop = SEARCH_POPUP_TOP + 54;
      searchMorphFromRef.current = {
        left: trigger.left - frame.left - barLeft,
        top: trigger.top - frame.top - barTop,
        width: trigger.width,
        height: trigger.height,
      };
    }
  }
  searchWasOpenRef.current = searchOpen;
  if (!searchOpen && searchBarGrown) setSearchBarGrown(false);
  const searchMorphFrom = searchMorphFromRef.current;
  const searchIslandFromButton = {
    ...searchMorphFrom,
    top: searchMorphFrom.top - 62,
    borderRadius: 9,
    opacity: 0,
  };

  const handlePlayFromSearch = useCallback(
    (track: any) => {
      playerEngine.primeUserGesture();
      if (!track) {
        return;
      }
      const durationMs = track.durationMs ?? track.duration_ms;
      const durationStr = durationMs
        ? `${Math.floor(durationMs / 60000)}:${Math.floor(
            (durationMs % 60000) / 1000,
          )
            .toString()
            .padStart(2, "0")}`
        : "";
      addHistoryItem({
        id: track.id,
        type: "track",
        title: track.title,
        subtitle: track.artists,
        coverUrl: track.coverUrl,
        explicit: track.explicit,
        duration: durationStr,
        durationMs,
        itemData: track,
      });
      void playerEngine.playTrack(
        track,
        [track],
        `${track.title} Radio`,
        track.coverUrl,
      );
    },
    [addHistoryItem],
  );

  const handleNavigateItem = useCallback(
    (it: any) => {
      closeSearch();
      if (
        it._type === "profile" ||
        it.type === "profile" ||
        activeFilter === "users"
      ) {
        const ref = it.username || it.id;
        if (!ref) return;
        addHistoryItem({
          id: it.id,
          type: "profile",
          title:
            it.title ||
            it.displayName ||
            (it.username ? `@${it.username}` : ""),
          subtitle: it.username ? `@${it.username}` : t("common.users"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        requestOpenProfile(ref);
      } else if (
        it._type === "artist" ||
        it.followers !== undefined ||
        activeFilter === "artists"
      ) {
        addHistoryItem({
          id: it.id,
          type: "artist",
          title: it.name || it.title,
          subtitle: t("common.artists"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        navigate(`/artist?id=${encodeURIComponent(it.id)}`);
      } else if (
        it._type === "playlist" ||
        it.owner !== undefined ||
        activeFilter === "playlists"
      ) {
        addHistoryItem({
          id: it.id,
          type: "playlist",
          title: it.name || it.title,
          subtitle: it.author || it.owner || t("common.playlists"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        if (it.isLinerPlaylist) {
          navigate(`/library/playlist?id=${encodeURIComponent(it.id)}`);
          return;
        }
        navigate(collectionPath("playlist", it.id), {
          state: collectionPreviewState({
            coverUrl: it.coverUrl,
            title: it.name || it.title,
            subtitle: it.author || it.owner,
          }),
        });
      } else if (
        it._type === "album" ||
        it.totalTracks !== undefined ||
        it.total_tracks !== undefined ||
        activeFilter === "albums"
      ) {
        addHistoryItem({
          id: it.id,
          type: "album",
          title: it.name || it.title,
          subtitle: it.artists || it.artist || t("common.albums"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        const albumTracks = Number(it.totalTracks ?? it.total_tracks);
        void openRelease(
          it.id,
          () =>
            navigate(collectionPath("album", it.id), {
              state: collectionPreviewState({
                coverUrl: it.coverUrl,
                title: it.name || it.title,
                subtitle: it.artists || it.artist,
              }),
            }),
          {
            trackCount: albumTracks > 0 ? albumTracks : undefined,
            releaseType:
              it.albumType === "single" || it.album_type === "single"
                ? "single"
                : undefined,
          },
        );
      }
    },
    [activeFilter, closeSearch, navigate, addHistoryItem, t],
  );

  const submitSearchQuery = useCallback(
    (queryToSubmit: string) => {
      const trimmed = queryToSubmit.trim();
      if (!trimmed) return;
      addHistoryItem({
        id: `query:${trimmed.toLowerCase()}`,
        type: "query",
        title: trimmed,
      });
    },
    [addHistoryItem],
  );

  const handleSelectHistoryQuery = useCallback(
    (queryText: string) => {
      setSearchQuery(queryText);
      submitSearchQuery(queryText);
      searchInputRef.current?.focus();
    },
    [submitSearchQuery],
  );

  return (
    <>
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            key="search-dim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 z-[50] bg-black/20 pointer-events-none rounded-[inherit]"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {searchOpen && (
          <motion.div
            key="search-popup-wrapper"
            ref={popupRef}
            initial={reduceMotion ? { opacity: 0 } : false}
            animate={reduceMotion ? { opacity: 1 } : undefined}
            exit={reduceMotion ? { opacity: 0 } : undefined}
            transition={{ duration: 0.18 }}
            className="absolute right-0 z-[60] flex flex-col items-center pointer-events-none pt-[54px]"
            style={{
              left: SEARCH_POPUP_LEFT,
              right: SHELL_EDGE_GAP,
              top: SEARCH_POPUP_TOP,
            }}
          >
            <div className="relative w-[min(660px,calc(100vw-72px))] h-[54px] pointer-events-auto">
              <motion.div
                aria-hidden="true"
                initial={
                  reduceMotion
                    ? false
                    : { ...searchMorphFrom, borderRadius: 9, opacity: 0 }
                }
                animate={{
                  left: 0,
                  top: 0,
                  width: "100%",
                  height: "100%",
                  borderRadius: 8,
                  opacity: 1,
                }}
                exit={
                  reduceMotion
                    ? undefined
                    : {
                        ...searchMorphFrom,
                        borderRadius: 9,
                        opacity: 0,
                        transition: {
                          ...SEARCH_POPUP_SPRING,
                          opacity: { duration: 0.1, delay: 0.12 },
                        },
                      }
                }
                transition={{
                  ...SEARCH_POPUP_SPRING,
                  opacity: { duration: 0.08 },
                }}
                onAnimationComplete={() => {
                  if (searchOpen) setSearchBarGrown(true);
                }}
                className="absolute bg-bg-panel border border-border-primary/50"
              />
              <motion.div
                initial={
                  reduceMotion ? false : { opacity: 0, filter: "blur(6px)" }
                }
                animate={SEARCH_CONTENT_IN}
                exit={reduceMotion ? undefined : SEARCH_CONTENT_OUT}
                className="relative h-full flex items-center px-[18px] gap-[14px]"
              >
                <span className="shrink-0 size-[19px] flex items-center justify-center text-text-tertiary">
                  <AnimatePresence mode="wait" initial={false}>
                    {searchLoading ? (
                      <motion.span
                        key="loader"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.1 }}
                        className="inline-block h-[17px] w-[17px] rounded-full border-[1.5px] border-text-secondary border-t-transparent animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <motion.span
                        key="icon"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.1 }}
                        className="inline-flex text-text-tertiary"
                      >
                        <Search3Line size={19} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>

                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder={t("common.search")}
                  autoFocus
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      submitSearchQuery(searchQuery);
                      runSearchNow();
                    }
                  }}
                  className="w-full flex-1 bg-transparent border-none outline-none text-text-primary text-[16px] placeholder:text-text-tertiary font-[400] tracking-tight"
                  style={{
                    lineHeight: "1.2",
                  }}
                />

                <AnimatePresence>
                  {searchQuery.length > 0 && (
                    <motion.button
                      key="clear-btn"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.12 }}
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearchQuery("");
                        searchInputRef.current?.focus();
                      }}
                      className="shrink-0 text-text-tertiary hover:text-text-primary transition-colors border-none bg-transparent p-0 flex items-center justify-center cursor-pointer"
                    >
                      <CloseCircleFill size={18} />
                    </motion.button>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>

            <AnimatePresence propagate>
              {(hasSearchQuery || historyItems.length > 0) && (
                <SearchIsland
                  key="search-island"
                  from={
                    searchBarGrown
                      ? SEARCH_ISLAND_FROM_BAR
                      : searchIslandFromButton
                  }
                  exitTo={searchIslandFromButton}
                  className={
                    hasSearchQuery
                      ? "max-h-[500px] h-[500px]"
                      : "max-h-[480px] h-auto"
                  }
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {hasSearchQuery ? (
                      <motion.div
                        key="search-results"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.08 }}
                        className="flex-1 min-h-0 flex flex-col"
                      >
                        <div className="flex gap-[6px] px-[14px] pt-[12px] pb-[6px] shrink-0 overflow-x-auto">
                          {SEARCH_FILTER_KEYS.map((key) => {
                            const label = filterLabels[key];
                            const isActive = activeFilter === key;
                            let Icon = GridFill;
                            if (key === "tracks") Icon = Music2Fill;
                            else if (key === "artists") Icon = User2Fill;
                            else if (key === "albums") Icon = AlbumFill;
                            else if (key === "playlists") Icon = PlaylistFill;
                            else if (key === "users") Icon = Group2Fill;

                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setActiveFilter(key)}
                                className={`
                                relative flex items-center gap-[7px] px-[13px] py-[7px] rounded-item text-[13.5px] font-normal transition-colors border-none bg-transparent cursor-pointer select-none shrink-0
                                ${
                                  isActive
                                    ? "text-text-primary font-medium"
                                    : "text-text-secondary hover:text-text-primary hover:bg-border-alpha-14"
                                }
                              `}
                                style={{
                                  lineHeight: "1.2",
                                }}
                              >
                                {isActive && (
                                  <motion.div
                                    layoutId="activeFilterPill"
                                    className="absolute inset-0 rounded-item bg-border-alpha-14 pointer-events-none z-0"
                                    transition={{
                                      type: "spring",
                                      stiffness: 450,
                                      damping: 35,
                                    }}
                                  />
                                )}
                                <span className="relative z-[1] flex items-center gap-[7px]">
                                  <Icon size={15} />
                                  <span>{label}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="relative flex-1 min-h-0 overflow-hidden">
                          <AnimatePresence mode="wait">
                            {isSearchEmpty ? (
                              <motion.div
                                key="search-empty"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.08 }}
                                className="flex h-full flex-col items-center justify-center gap-[6px] px-[20px] text-center"
                              >
                                <p className="m-0 text-label text-text-primary font-medium">
                                  {t("common.no_results")}
                                </p>
                                <p className="m-0 text-caption text-text-tertiary">
                                  {t("common.try_another_search")}
                                </p>
                              </motion.div>
                            ) : searchResults.length > 0 ? (
                              <motion.div
                                key={`search-results-${activeFilter}`}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.08 }}
                                className="h-full w-full"
                              >
                                <SearchResultsList
                                  items={searchResults}
                                  isArtistSearchFilter={isArtistSearchFilter}
                                  isPlaylistSearchFilter={
                                    isPlaylistSearchFilter
                                  }
                                  isUserSearchFilter={isUserSearchFilter}
                                  onPlayFromSearch={handlePlayFromSearch}
                                  onNavigateItem={handleNavigateItem}
                                  onScroll={updateSearchMask}
                                  scrollRef={searchScrollRef}
                                  maskStyle={{
                                    WebkitMaskImage: searchScrollMask,
                                    maskImage: searchScrollMask,
                                  }}
                                  partialWarning={partialWarning}
                                />
                              </motion.div>
                            ) : null}
                          </AnimatePresence>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="search-history"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.08 }}
                        className="flex-1 min-h-0 flex flex-col"
                      >
                        <SearchHistoryList
                          onSelectQuery={handleSelectHistoryQuery}
                          onPlayTrack={handlePlayFromSearch}
                          onNavigateItem={handleNavigateItem}
                          onScroll={updateSearchMask}
                          scrollRef={searchScrollRef}
                          maskStyle={{
                            WebkitMaskImage: searchScrollMask,
                            maskImage: searchScrollMask,
                          }}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </SearchIsland>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
