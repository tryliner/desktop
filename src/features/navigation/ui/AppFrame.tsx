import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
  useSyncExternalStore,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  collectionPath,
  collectionPreviewState,
} from "@/features/collection/lib/collectionPreview";
import { openRelease } from "@/features/collection/lib/openRelease";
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
import Header from "./Header";
import Sidebar from "./Sidebar";
import { cn } from "@/shared/lib";
import { requestOpenProfile } from "@/shared/utils/openProfile";
import WindowControlsNotch from "./WindowControlsNotch";
import RightDrawer from "./RightDrawer";
import { FullscreenRouteContext } from "../fullscreenRouteContext";
import DynamicBlurBackground from "./DynamicBlurBackground";
import { useGlobalShortcuts } from "../hooks/useGlobalShortcuts";
import { useDisableButtonFocus } from "../hooks/useDisableButtonFocus";
import { useWindowPresence } from "../hooks/useWindowPresence";
import { useWindowState } from "../hooks/useWindowState";
import {
  useSearchTracks,
  useSearchAll,
  useSearchArtists,
  useSearchAlbums,
  useSearchPlaylists,
  useSearchProfiles,
} from "@/features/search/hooks";
import { mediaUrl, toClientTrack, toMaxQualityAvatarUrl } from "@/shared/api";
import {
  FullscreenPlayer,
  playerEngine,
  MiniPlayer,
  usePlayerStore,
} from "@/features/player";
import SearchResultsList from "@/features/search/ui/SearchResultsList";
import { SearchHistoryList, useSearchHistoryStore } from "@/features/search";
import {
  SearchDiscoverEmpty,
  SearchDiscoverMatchesBar,
  matchDiscoverForQuery,
  type DiscoverPlaylistCardItem,
} from "@/features/discover";
import { useTranslation } from "@/languages";
import { useTheme } from "next-themes";
import {
  AddToPlaylistModal,
  AddToLibraryModal,
  RemoveFromPlaylistModal,
  RemoveFromLibraryModal,
  ImportLikesModal,
  ImportReviewModal,
  LocalDropZone,
  CreatePlaylistModal,
  useModalStore,
} from "@/features/library";
import {
  SettingsModal,
  useEffectiveCoverGlow,
  useMotionPrefsStore,
} from "@/features/settings";
import { UpdateModal, UpdateToastBridge } from "@/features/updater";
import { YoutubeSignInNotice } from "@/features/youtube-auth";
import { HumanCheckNotice } from "@/features/human-check";

interface AppFrameProps {
  children: React.ReactNode;
}

const RIGHT_DRAWER_WIDTH = 440;
const SIDEBAR_WIDTH = 52;
const SHELL_EDGE_GAP = 6;
const RIGHT_DRAWER_TRANSITION = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
} as const;
const SEARCH_POPUP_LEFT = SIDEBAR_WIDTH + SHELL_EDGE_GAP;
const SEARCH_POPUP_TOP = 6;
// critically damped (damping = 2 * sqrt(stiffness * mass)): an overshoot past the
// final size settles back by a few pixels at the end, which reads as shrinking
const SEARCH_POPUP_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;
const SEARCH_CONTENT_HIDDEN = { opacity: 0, filter: "blur(6px)" } as const;
const SEARCH_CONTENT_IN = {
  opacity: 1,
  filter: "blur(0px)",
  transition: { duration: 0.16, ease: "easeOut", delay: 0.07 },
} as const;
const SEARCH_CONTENT_OUT = {
  ...SEARCH_CONTENT_HIDDEN,
  transition: { duration: 0.08, ease: "easeIn" },
} as const;
// with the grow turned off in settings: the plain drop and fade search had before
const SEARCH_SLIDE_EASE = [0.16, 1, 0.3, 1] as const;
const SEARCH_SLIDE_SHOWN = { opacity: 1, y: 0, scale: 1 } as const;
const SEARCH_BAR_SLIDE_HIDDEN = { opacity: 0, y: -12, scale: 0.99 } as const;
const SEARCH_ISLAND_SLIDE_HIDDEN = { opacity: 0, y: -6, scale: 0.99 } as const;
// when the bar is already open (switching history / results), the island's
// background starts as a sliver at the bar's bottom edge, across the 8px gap
const SEARCH_ISLAND_FROM_BAR = { top: -8, height: 8, opacity: 0 } as const;
// morph: grows out of the sidebar button; slide: the setting is off;
// fade: the system asks for reduced motion
type SearchMotionMode = "morph" | "slide" | "fade";
const SEARCH_QUERY_CACHE_TTL_MS = 60_000;
const LEGACY_LAYOUT_STORAGE_KEYS = [
  "liner_right_sidebar",
  "liner_sidebar_position",
  "liner_sidebar_width",
  "liner_queue_popup_open",
] as const;

// the panel under the search bar: its background flies out of the sidebar search
// button together with the bar (or out of the bar, if it appears once search is
// already open) and back into the button on close; its content fades in on top
function SearchIsland({
  motionMode,
  from,
  exitTo,
  className,
  children,
}: {
  motionMode: SearchMotionMode;
  from: Record<string, number>;
  exitTo: Record<string, number>;
  className: string;
  children: React.ReactNode;
}) {
  const morph = motionMode === "morph";
  const slide = motionMode === "slide";
  return (
    <motion.div
      initial={slide ? SEARCH_ISLAND_SLIDE_HIDDEN : false}
      animate={slide ? SEARCH_SLIDE_SHOWN : undefined}
      exit={slide ? SEARCH_ISLAND_SLIDE_HIDDEN : undefined}
      transition={{ duration: 0.1, ease: SEARCH_SLIDE_EASE }}
      className={cn(
        "relative w-[min(660px,calc(100vw-72px))] mt-[8px] pointer-events-auto flex flex-col",
        className,
      )}
    >
      <motion.div
        aria-hidden="true"
        initial={morph ? from : false}
        animate={{
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          borderRadius: 8,
          opacity: 1,
        }}
        exit={
          morph
            ? {
                ...exitTo,
                transition: {
                  ...SEARCH_POPUP_SPRING,
                  opacity: { duration: 0.1, delay: 0.12 },
                },
              }
            : undefined
        }
        transition={{ ...SEARCH_POPUP_SPRING, opacity: { duration: 0.08 } }}
        className="absolute bg-bg-panel border border-border-primary/50"
      />
      <motion.div
        initial={morph ? SEARCH_CONTENT_HIDDEN : false}
        animate={SEARCH_CONTENT_IN}
        exit={morph ? SEARCH_CONTENT_OUT : undefined}
        className="relative flex-1 min-h-0 flex flex-col overflow-hidden rounded-control"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

const AppOverlays = memo(function AppOverlays() {
  return (
    <>
      <AddToPlaylistModal />
      <AddToLibraryModal />
      <RemoveFromPlaylistModal />
      <RemoveFromLibraryModal />
      <ImportLikesModal />
      <CreatePlaylistModal />
      <ImportReviewModal />
      <LocalDropZone />
      <SettingsModal />
      <UpdateModal />
      <YoutubeSignInNotice />
      {/* cloudflare's check when the edge challenges an api call after sign-in;
          the login page mounts its own */}
      <HumanCheckNotice />
      <UpdateToastBridge />
    </>
  );
});

export default function AppFrame({ children }: AppFrameProps) {
  const location = useLocation();
  const { pathname, search } = location;
  const navigate = useNavigate();
  const { t, locale } = useTranslation();
  const { isEdgeToEdge } = useWindowState();

  const searchOpen = useModalStore((state) => state.searchOpen);
  const openSearch = useModalStore((state) => state.openSearch);
  const closeSearch = useModalStore((state) => state.closeSearch);
  const toggleSearch = useModalStore((state) => state.toggleSearch);
  const openSettings = useModalStore((state) => state.openSettings);

  const [searchQuery, setSearchQuery] = useState("");
  const [queuePopupOpen, setQueuePopupOpen] = useState(false);
  const fullscreenPlayerOpen = usePlayerStore((state) => state.fullscreen);
  const setFullscreenPlayerOpen = usePlayerStore(
    (state) => state.setFullscreen,
  );
  const [fullscreenEffectsReady, setFullscreenEffectsReady] = useState(false);

  useEffect(() => {
    if (pathname === "/settings") {
      openSettings();
      navigate("/", { replace: true });
    }
  }, [pathname, openSettings, navigate]);

  useEffect(() => {
    for (const key of LEGACY_LAYOUT_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  }, []);

  const handleQueuePopupToggle = useCallback((open: boolean) => {
    setQueuePopupOpen(open);
  }, []);

  const handleQueuePopupToggleRequest = useCallback(() => {
    setQueuePopupOpen((current) => !current);
  }, []);

  const shouldShowMiniPlayer = useSyncExternalStore(
    playerEngine.subscribe,
    () => {
      const state = playerEngine.getSnapshot();
      return state.currentTrack !== null && state.status !== "idle";
    },
    () => false,
  );

  const hasCurrentTrack = useSyncExternalStore(
    playerEngine.subscribe,
    () => playerEngine.getSnapshot().currentTrack !== null,
    () => false,
  );

  const appFrameRef = useRef<HTMLDivElement>(null);
  const queueDrawerRef = useRef<HTMLDivElement>(null);
  const searchPopupRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLDivElement>(null);
  const prevLocationRef = useRef(pathname + search);

  useEffect(() => {
    if (prevLocationRef.current !== pathname + search) {
      prevLocationRef.current = pathname + search;
      if (searchOpen && searchQuery.trim().length === 0) {
        closeSearch();
      }
    }
  }, [pathname, search, searchOpen, searchQuery, closeSearch]);

  useLayoutEffect(() => {
    const main = mainScrollRef.current;
    if (main && main.scrollTop !== 0) main.scrollTop = 0;
  }, [pathname, search]);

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
    requestAnimationFrame(() => {
      const input = searchInputRef.current;
      if (!input) return;
      input.focus();
      input.select();
    });
    return () => cancelAnimationFrame(id);
  }, [searchOpen, updateSearchMask]);

  const miniPlayerContainerRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const searchScrollRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  type SearchFilterKey =
    "all" | "tracks" | "artists" | "albums" | "playlists" | "users";
  const filterKeys: SearchFilterKey[] = [
    "all",
    "tracks",
    "artists",
    "albums",
    "playlists",
    "users",
  ];
  const filterLabels: Record<SearchFilterKey, string> = {
    all: t("common.all"),
    tracks: t("common.songs"),
    artists: t("common.artists"),
    albums: t("common.albums"),
    playlists: t("common.playlists"),
    users: t("common.users"),
  };

  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>("all");
  const isAllSearchFilter = activeFilter === "all";
  const isTrackSearchFilter = activeFilter === "tracks";
  const isArtistSearchFilter = activeFilter === "artists";
  const isAlbumSearchFilter = activeFilter === "albums";
  const isPlaylistSearchFilter = activeFilter === "playlists";
  const isUserSearchFilter = activeFilter === "users";
  const hasSearchQuery = searchQuery.trim().length > 0;
  const isFullscreenRoute = pathname === "/player";
  const isFullscreenPlayer = isFullscreenRoute || fullscreenPlayerOpen;
  const shellChildrenRef = useRef<React.ReactNode>(null);
  if (!isFullscreenRoute) {
    shellChildrenRef.current = children;
  }
  const isRightDrawerOpen =
    queuePopupOpen && !searchOpen && !isFullscreenPlayer;

  const openFullscreenPlayer = useCallback(() => {
    setFullscreenPlayerOpen(true);
  }, [setFullscreenPlayerOpen]);

  const closeFullscreenPlayer = useCallback(() => {
    setFullscreenPlayerOpen(false);
  }, [setFullscreenPlayerOpen]);

  const handleCloseFullscreen = useCallback(() => {
    if (fullscreenPlayerOpen) {
      setFullscreenPlayerOpen(false);
    } else if (isFullscreenRoute) {
      navigate("/", { replace: true });
    }
  }, [
    fullscreenPlayerOpen,
    isFullscreenRoute,
    navigate,
    setFullscreenPlayerOpen,
  ]);

  useEffect(() => {
    if (isFullscreenPlayer && !hasCurrentTrack) {
      handleCloseFullscreen();
    }
  }, [isFullscreenPlayer, hasCurrentTrack, handleCloseFullscreen]);

  const openRightPanel = useCallback(() => setQueuePopupOpen(true), []);
  const closeRightPanel = useCallback(() => setQueuePopupOpen(false), []);

  const isBackNavigableRoute =
    pathname === "/artist" ||
    pathname === "/library/playlist" ||
    pathname === "/library/local" ||
    pathname === "/library/cached" ||
    pathname === "/library/saved" ||
    pathname === "/collection";
  const handleEscapeFallback = useCallback(() => {
    if (queuePopupOpen || searchOpen || isFullscreenPlayer) return false;
    if (!isBackNavigableRoute) return false;
    if (window.history.length > 1) navigate(-1);
    else navigate("/library");
    return true;
  }, [
    isBackNavigableRoute,
    queuePopupOpen,
    searchOpen,
    isFullscreenPlayer,
    navigate,
  ]);

  useDisableButtonFocus();
  useWindowPresence();

  useGlobalShortcuts({
    searchOpen,
    openSearch,
    closeSearch,
    rightPanelOpen: queuePopupOpen,
    openRightPanel,
    closeRightPanel,
    fullscreenOpen: isFullscreenPlayer,
    openFullscreen: openFullscreenPlayer,
    closeFullscreen: handleCloseFullscreen,
    onEscapeFallback: handleEscapeFallback,
  });
  const [searchScrollMask, setSearchScrollMask] = useState(
    "linear-gradient(to bottom, black 0%, black 100%)",
  );
  // one object per mask, so the memoized lists skip the frame's other re-renders
  const searchMaskStyle = useMemo(
    () => ({ WebkitMaskImage: searchScrollMask, maskImage: searchScrollMask }),
    [searchScrollMask],
  );
  const addHistoryItem = useSearchHistoryStore((state) => state.addItem);
  const historyItems = useSearchHistoryStore((state) => state.items);
  const {
    items: allResults,
    loading: allLoading,
    hasLoaded: allHasLoaded,
    runNow: runAllSearchNow,
    partialWarning,
  } = useSearchAll(searchQuery, {
    enabled: searchOpen && isAllSearchFilter,
    limit: 20,
    debounceMs: 320,
  });

  const {
    tracks: trackResults,
    loading: trackLoading,
    hasLoaded: trackHasLoaded,
    runNow: runTrackSearchNow,
  } = useSearchTracks(searchQuery, {
    enabled: searchOpen && isTrackSearchFilter,
    limit: 20,
    debounceMs: 320,
  });

  const {
    artists: artistResults,
    loading: artistLoading,
    hasLoaded: artistHasLoaded,
    runNow: runArtistSearchNow,
  } = useSearchArtists(searchQuery, {
    enabled: searchOpen && isArtistSearchFilter,
    limit: 20,
    debounceMs: 320,
  });

  const {
    albums: albumResults,
    loading: albumLoading,
    hasLoaded: albumHasLoaded,
    runNow: runAlbumSearchNow,
  } = useSearchAlbums(searchQuery, {
    enabled: searchOpen && isAlbumSearchFilter,
    limit: 20,
    debounceMs: 320,
  });

  const {
    playlists: playlistResults,
    loading: playlistLoading,
    hasLoaded: playlistHasLoaded,
    runNow: runPlaylistSearchNow,
  } = useSearchPlaylists(searchQuery, {
    enabled: searchOpen && isPlaylistSearchFilter,
    limit: 20,
    debounceMs: 320,
  });

  const {
    profiles: profileResults,
    loading: profileLoading,
    hasLoaded: profileHasLoaded,
    runNow: runProfileSearchNow,
  } = useSearchProfiles(searchQuery, {
    enabled: searchOpen && isUserSearchFilter,
    limit: 20,
    debounceMs: 250,
  });

  const searchResults = useMemo(() => {
    if (isAllSearchFilter) {
      return allResults.map((item: any) => {
        if (item.type === "profile") {
          return {
            ...item,
            _type: "profile",
            coverUrl: item.coverUrl ? mediaUrl(item.coverUrl) : "",
          };
        }
        const coverUrl = item.cover
          ? mediaUrl(item.cover.url)
          : item.coverUrl
            ? mediaUrl(item.coverUrl)
            : "";
        if (item.type === "track") {
          const clientTrack = toClientTrack(item);
          return {
            ...clientTrack,
            ...item,
            _type: "track",
            coverUrl: clientTrack.coverUrl || coverUrl,
            artists: clientTrack.artists,
            artistId: clientTrack.artistId,
            artistList: clientTrack.artistList,
          };
        }
        if (item.type === "artist") {
          return {
            ...item,
            _type: "artist",
            title: item.name,
            coverUrl: toMaxQualityAvatarUrl(coverUrl),
            artists: "",
          };
        }
        if (item.type === "album") {
          return {
            ...item,
            _type: "album",
            coverUrl,
            artists: Array.isArray(item.artists)
              ? item.artists.map((a: any) => a.name).join(", ")
              : (item.artists ?? ""),
            artistId: item.artists?.[0]?.id,
            artistList: Array.isArray(item.artists)
              ? item.artists.map((a: any) => ({ id: a.id, name: a.name }))
              : undefined,
          };
        }
        return {
          ...item,
          _type: item.type,
          coverUrl,
          artists: item.author ?? item.owner ?? item.artists ?? "",
          artistId: item.artists?.[0]?.id,
          artistList: Array.isArray(item.artists)
            ? item.artists.map((a: any) => ({ id: a.id, name: a.name }))
            : undefined,
        };
      });
    }
    if (isTrackSearchFilter)
      return trackResults.map((t: any) => {
        const clientTrack = toClientTrack(t);
        return {
          ...clientTrack,
          ...t,
          _type: "track",
          coverUrl:
            clientTrack.coverUrl ||
            (t.cover ? mediaUrl(t.cover.url) : (t.coverUrl ?? "")),
          artists: clientTrack.artists,
          artistId: clientTrack.artistId,
          artistList: clientTrack.artistList,
        };
      });
    if (isArtistSearchFilter)
      return artistResults.map((a: any) => ({
        ...a,
        _type: "artist",
        title: a.name,
        coverUrl: toMaxQualityAvatarUrl(
          a.cover ? mediaUrl(a.cover.url) : (a.coverUrl ?? ""),
        ),
      }));
    if (isAlbumSearchFilter)
      return albumResults.map((a: any) => ({
        ...a,
        _type: "album",
        coverUrl: a.cover ? mediaUrl(a.cover.url) : (a.coverUrl ?? ""),
        artists: Array.isArray(a.artists)
          ? a.artists.map((ar: any) => ar.name).join(", ")
          : (a.artists ?? ""),
        artistId: a.artists?.[0]?.id,
        artistList: Array.isArray(a.artists)
          ? a.artists.map((ar: any) => ({ id: ar.id, name: ar.name }))
          : undefined,
      }));
    if (isPlaylistSearchFilter)
      return playlistResults.map((p: any) => ({
        ...p,
        _type: "playlist",
        coverUrl: p.cover
          ? mediaUrl(p.cover.url)
          : p.coverUrl
            ? mediaUrl(p.coverUrl)
            : "",
      }));
    if (isUserSearchFilter)
      return profileResults.map((u) => ({
        ...u,
        _type: "profile",
        title: u.displayName || (u.username ? `@${u.username}` : ""),
        coverUrl: u.avatarUrl ? mediaUrl(u.avatarUrl) : "",
      }));
    return [];
  }, [
    isAllSearchFilter,
    isTrackSearchFilter,
    isArtistSearchFilter,
    isAlbumSearchFilter,
    isPlaylistSearchFilter,
    isUserSearchFilter,
    allResults,
    trackResults,
    artistResults,
    albumResults,
    playlistResults,
    profileResults,
  ]);

  const searchLoading = isAllSearchFilter
    ? allLoading
    : isTrackSearchFilter
      ? trackLoading
      : isArtistSearchFilter
        ? artistLoading
        : isAlbumSearchFilter
          ? albumLoading
          : isPlaylistSearchFilter
            ? playlistLoading
            : profileLoading;

  const searchHasLoaded = isAllSearchFilter
    ? allHasLoaded
    : isTrackSearchFilter
      ? trackHasLoaded
      : isArtistSearchFilter
        ? artistHasLoaded
        : isAlbumSearchFilter
          ? albumHasLoaded
          : isPlaylistSearchFilter
            ? playlistHasLoaded
            : profileHasLoaded;

  const hasDiscoverMatches = useMemo(() => {
    if (!hasSearchQuery || (!isAllSearchFilter && !isPlaylistSearchFilter)) {
      return false;
    }
    const { cards, customMix } = matchDiscoverForQuery(searchQuery, locale);
    return cards.length > 0 || (isPlaylistSearchFilter && Boolean(customMix));
  }, [
    hasSearchQuery,
    isAllSearchFilter,
    isPlaylistSearchFilter,
    locale,
    searchQuery,
  ]);

  const isSearchEmpty =
    searchQuery.trim().length >= 2 &&
    !searchLoading &&
    searchHasLoaded &&
    searchResults.length === 0 &&
    !hasDiscoverMatches;

  const runSearchNow = () => {
    if (isAllSearchFilter) {
      runAllSearchNow();
      return;
    }
    if (isTrackSearchFilter) runTrackSearchNow();
    if (isArtistSearchFilter) runArtistSearchNow();
    if (isAlbumSearchFilter) runAlbumSearchNow();
    if (isPlaylistSearchFilter) runPlaylistSearchNow();
    if (isUserSearchFilter) runProfileSearchNow();
  };

  useEffect(() => {
    if (isFullscreenPlayer) {
      setQueuePopupOpen(false);
      closeSearch();
    }
  }, [isFullscreenPlayer, closeSearch]);

  useEffect(() => {
    const onGlobalPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      if (
        target instanceof Element &&
        (target.closest("[data-dialog-container]") ||
          target.closest("[data-dialog-backdrop]") ||
          target.closest("[data-dropdown-menu]") ||
          // a toast action (e.g. Undo after removing a queue track) must not close the open drawer
          target.closest("[data-toast]"))
      ) {
        return;
      }
      if (searchOpen) {
        if (searchPopupRef.current?.contains(target)) {
          return;
        }
        if (sidebarRef.current?.contains(target)) {
          return;
        }
        closeSearch();
      }
      if (queuePopupOpen) {
        if (queueDrawerRef.current?.contains(target)) {
          return;
        }
        if (miniPlayerContainerRef.current?.contains(target)) {
          return;
        }
        if (sidebarRef.current?.contains(target)) {
          return;
        }
        if (
          event.clientY <= 32 ||
          (target instanceof Element && target.closest("[data-window-drag]"))
        ) {
          return;
        }
        if (queuePopupOpen) {
          handleQueuePopupToggle(false);
        }
      }
    };

    document.addEventListener("mousedown", onGlobalPointerDown, true);
    return () => {
      document.removeEventListener("mousedown", onGlobalPointerDown, true);
    };
  }, [searchOpen, queuePopupOpen, handleQueuePopupToggle, closeSearch]);

  const handleSearchToggle = useCallback(() => {
    toggleSearch();
  }, [toggleSearch]);

  // the search bar's background grows out of the sidebar search button and shrinks
  // back into it; the button rect is measured when search opens (from any entry
  // point), relative to the bar, and kept for the exit
  const reduceMotion = useReducedMotion();
  const popupMorph = useMotionPrefsStore((state) => state.popupMorph);
  const searchMotion: SearchMotionMode = reduceMotion
    ? "fade"
    : popupMorph
      ? "morph"
      : "slide";
  const morphSearch = searchMotion === "morph";
  // a ref, not state: it is only read when the island mounts, and setting state
  // re-rendered the whole frame right in the middle of the island's animation
  const searchBarGrownRef = useRef(false);
  const searchMorphFromRef = useRef({ left: 0, top: 0, width: 0, height: 0 });
  const searchWasOpenRef = useRef(false);
  if (searchOpen && !searchWasOpenRef.current) {
    const frame = appFrameRef.current?.getBoundingClientRect();
    const trigger = sidebarRef.current
      ?.querySelector("[data-search-trigger]")
      ?.getBoundingClientRect();
    if (frame && trigger) {
      // mirrors the bar's w-[min(660px,calc(100vw-72px))], centred in the wrapper,
      // and the wrapper's pt-[54px]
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
  // the results island waits for the bar to finish growing only on open
  if (!searchOpen) searchBarGrownRef.current = false;
  const searchMorphFrom = searchMorphFromRef.current;
  // the island sits under the bar: 54px bar + 8px gap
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

  const handleOpenDiscoverPlaylist = useCallback(
    (card: DiscoverPlaylistCardItem) => {
      closeSearch();
      addHistoryItem({
        id: card.id,
        type: "playlist",
        title: card.title,
        subtitle: card.subtitle,
        coverUrl: "",
        itemData: {
          id: card.id,
          _type: "playlist",
          title: card.title,
          owner: card.subtitle,
          coverUrl: "",
        },
      });
      navigate(collectionPath("playlist", card.id), {
        state: collectionPreviewState({
          title: card.title,
          subtitle: card.subtitle,
        }),
      });
    },
    [addHistoryItem, closeSearch, navigate],
  );

  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme
    ? resolvedTheme === "dark"
    : typeof document !== "undefined" &&
      (document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") &&
          window.matchMedia?.("(prefers-color-scheme: dark)")?.matches));
  const coverGlow = useEffectiveCoverGlow();

  return (
    <div
      ref={appFrameRef}
      className={`app-shell-enter relative flex flex-col h-full w-full overflow-hidden p-1.5 gap-1.5 ${
        isFullscreenPlayer ? "bg-black" : "bg-bg-canvas"
      } ${isEdgeToEdge ? "rounded-none" : "rounded-item"}`}
      style={isEdgeToEdge ? undefined : { clipPath: "inset(0 round 12px)" }}
      onScroll={(e) => {
        if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0;
        if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
      }}
    >
      <div
        className={cn(
          "flex-1 min-h-0 flex flex-row w-full gap-1.5 overflow-hidden relative z-10",
          fullscreenPlayerOpen && fullscreenEffectsReady && "invisible",
        )}
      >
        <aside
          ref={sidebarRef}
          className="w-[56px] shrink-0 z-[45] relative flex flex-col"
        >
          <Sidebar
            searchOpen={searchOpen}
            onSearchToggle={handleSearchToggle}
          />
        </aside>

        <div className="flex-1 flex flex-col min-w-0 h-full relative gap-1 overflow-hidden">
          <AnimatePresence>
            {!isFullscreenPlayer && (
              <motion.div
                key="app-header-container"
                initial={{ opacity: 1 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="shrink-0 z-[45]"
              >
                <Header
                  searchOpen={searchOpen}
                  onSearchToggle={handleSearchToggle}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex-1 min-h-0 flex flex-col relative">
            {/* the queue doesn't squeeze the page: the page keeps its width and is only
              clipped on the right, the queue sits in the uncovered gap of the canvas */}
            <motion.main
              initial={false}
              animate={{
                clipPath: isRightDrawerOpen
                  ? `inset(0px ${RIGHT_DRAWER_WIDTH + SHELL_EDGE_GAP}px 0px 0px round 14px)`
                  : "inset(0px 0px 0px 0px round 14px)",
              }}
              transition={RIGHT_DRAWER_TRANSITION}
              className={cn(
                // the header only sits on the right now, so pages start at the top:
                // with their own 8px the hero lines up with the sidebar logo (16px)
                "flex-1 min-w-0 flex flex-col relative h-full overflow-hidden bg-bg-primary [--page-inset-top:8px]",
                "rounded-[14px]",
                "[--page-inset-bottom:0px] [--floating-inset-bottom:0px]",
              )}
            >
              {coverGlow ? <DynamicBlurBackground isDark={isDark} /> : null}
              <div
                ref={mainScrollRef}
                className={`relative z-10 h-full ${
                  searchOpen || isFullscreenPlayer
                    ? "overflow-hidden"
                    : "overflow-y-auto"
                }`}
              >
                <div className="h-full w-full">
                  {isFullscreenRoute ? shellChildrenRef.current : children}
                </div>
              </div>

              {searchOpen && (
                <div
                  className="absolute inset-0 pointer-events-auto z-[30]"
                  onClick={() => closeSearch()}
                />
              )}
            </motion.main>

            {!isFullscreenPlayer && (
              <AnimatePresence initial={false}>
                {isRightDrawerOpen && (
                  <motion.aside
                    key="right-drawer"
                    ref={queueDrawerRef}
                    initial={{ x: RIGHT_DRAWER_WIDTH + SHELL_EDGE_GAP }}
                    animate={{ x: 0 }}
                    exit={{ x: RIGHT_DRAWER_WIDTH + SHELL_EDGE_GAP }}
                    transition={RIGHT_DRAWER_TRANSITION}
                    className="pointer-events-auto absolute top-0 bottom-0 right-0 z-[50]"
                    style={{ width: RIGHT_DRAWER_WIDTH }}
                  >
                    <RightDrawer />
                  </motion.aside>
                )}
              </AnimatePresence>
            )}
          </div>

          {shouldShowMiniPlayer && (
            <div
              ref={miniPlayerContainerRef}
              // Above the right drawer (z-50) so the player's volume/speed/queue
              // popups, which live in this stacking context, aren't hidden by it.
              className="relative z-[55] w-full shrink-0"
            >
              <MiniPlayer
                embedded
                onQueueOpenChange={handleQueuePopupToggle}
                onQueueToggle={handleQueuePopupToggleRequest}
                onFullscreenOpen={openFullscreenPlayer}
              />
            </div>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {fullscreenPlayerOpen ? (
          <motion.div
            key="fullscreen-player-overlay"
            data-theme="dark"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={() =>
              setFullscreenEffectsReady(fullscreenPlayerOpen)
            }
            className={`dark absolute inset-0 z-[70] overflow-hidden rounded-[inherit] bg-black ${
              fullscreenEffectsReady ? "" : "will-change-transform"
            }`}
          >
            <FullscreenPlayer
              onClose={closeFullscreenPlayer}
              effectsReady={fullscreenEffectsReady}
            />
          </motion.div>
        ) : isFullscreenRoute ? (
          <div
            data-theme="dark"
            className="dark absolute inset-0 z-[70] overflow-hidden rounded-[inherit] bg-black"
          >
            <FullscreenRouteContext.Provider value>
              {children}
            </FullscreenRouteContext.Provider>
          </div>
        ) : null}
      </AnimatePresence>

      {/* dims the whole window, header and player included; clicks pass through so
          window controls and dragging keep working, the page is guarded above */}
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
            ref={searchPopupRef}
            initial={
              morphSearch
                ? false
                : searchMotion === "slide"
                  ? SEARCH_BAR_SLIDE_HIDDEN
                  : { opacity: 0 }
            }
            animate={
              morphSearch
                ? undefined
                : searchMotion === "slide"
                  ? SEARCH_SLIDE_SHOWN
                  : { opacity: 1 }
            }
            exit={
              morphSearch
                ? undefined
                : searchMotion === "slide"
                  ? SEARCH_BAR_SLIDE_HIDDEN
                  : { opacity: 0 }
            }
            transition={{ duration: 0.18, ease: SEARCH_SLIDE_EASE }}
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
                  morphSearch
                    ? { ...searchMorphFrom, borderRadius: 9, opacity: 0 }
                    : false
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
                  morphSearch
                    ? {
                        ...searchMorphFrom,
                        borderRadius: 9,
                        opacity: 0,
                        transition: {
                          ...SEARCH_POPUP_SPRING,
                          opacity: { duration: 0.1, delay: 0.12 },
                        },
                      }
                    : undefined
                }
                transition={{
                  ...SEARCH_POPUP_SPRING,
                  opacity: { duration: 0.08 },
                }}
                onAnimationComplete={() => {
                  if (searchOpen) searchBarGrownRef.current = true;
                }}
                className="absolute bg-bg-panel border border-border-primary/50"
              />
              <motion.div
                initial={morphSearch ? SEARCH_CONTENT_HIDDEN : false}
                animate={SEARCH_CONTENT_IN}
                exit={morphSearch ? SEARCH_CONTENT_OUT : undefined}
                className="relative h-full flex items-center px-[18px] gap-[14px]"
              >
                {/* fixed to the icon's size so swapping to the smaller spinner doesn't shift the input */}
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

            {/* propagate: without it closing search drops the island instantly instead
                of running its exit back into the sidebar button */}
            <AnimatePresence propagate>
              <SearchIsland
                key="search-island"
                motionMode={searchMotion}
                from={
                  searchBarGrownRef.current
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
                        {filterKeys.map((key) => {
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

                      {(isAllSearchFilter || isPlaylistSearchFilter) && (
                        <SearchDiscoverMatchesBar
                          query={searchQuery}
                          isPlaylistTab={isPlaylistSearchFilter}
                          onOpenDiscover={handleOpenDiscoverPlaylist}
                        />
                      )}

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
                                isPlaylistSearchFilter={isPlaylistSearchFilter}
                                isUserSearchFilter={isUserSearchFilter}
                                onPlayFromSearch={handlePlayFromSearch}
                                onNavigateItem={handleNavigateItem}
                                onScroll={updateSearchMask}
                                scrollRef={searchScrollRef}
                                maskStyle={searchMaskStyle}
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
                      className="flex-1 min-h-0 flex flex-col overflow-y-auto"
                    >
                      {historyItems.length > 0 && (
                        <SearchHistoryList
                          onSelectQuery={handleSelectHistoryQuery}
                          onPlayTrack={handlePlayFromSearch}
                          onNavigateItem={handleNavigateItem}
                          onScroll={updateSearchMask}
                          scrollRef={searchScrollRef}
                          maskStyle={searchMaskStyle}
                        />
                      )}
                      <SearchDiscoverEmpty
                        onOpenDiscover={handleOpenDiscoverPlaylist}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </SearchIsland>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <AppOverlays />
      {isFullscreenPlayer && (
        <div
          data-theme="dark"
          className="dark absolute top-1.5 right-1.5 z-[80]"
        >
          <WindowControlsNotch tone="glass" blur />
        </div>
      )}
    </div>
  );
}
