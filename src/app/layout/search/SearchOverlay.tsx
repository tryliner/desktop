import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useModalStore } from "@/shared/library/modalStore";
import { SearchResultsList } from "@/widgets/search-results";
import { SearchHistoryList } from "@/widgets/search-results";
import { useSearchHistoryStore } from "@/shared/search/searchHistoryStore";
import { useTranslation } from "@/languages";
import { SHELL_EDGE_GAP } from "../layoutMetrics";
import {
  SEARCH_BAR_SLIDE_HIDDEN,
  SEARCH_ISLAND_FROM_BAR,
  SEARCH_POPUP_LEFT,
  SEARCH_POPUP_SPRING,
  SEARCH_POPUP_TOP,
  SEARCH_QUERY_CACHE_TTL_MS,
  SEARCH_SLIDE_EASE,
  SEARCH_SLIDE_SHOWN,
  type SearchMotionMode,
} from "./searchMotion";
import { useMotionPrefsStore } from "@/shared/preferences/motionPrefsStore";
import { SearchIsland } from "./SearchIsland";
import { SearchInputRow } from "./SearchInputRow";
import { SearchFilterTabs } from "./SearchFilterTabs";
import { useSearchActions } from "./useSearchActions";
import { useGlobalSearch } from "./useGlobalSearch";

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
  const searchMaskStyle = useMemo(
    () => ({ WebkitMaskImage: searchScrollMask, maskImage: searchScrollMask }),
    [searchScrollMask],
  );
  const hasSearchQuery = searchQuery.trim().length > 0;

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
    requestAnimationFrame(() => {
      const input = searchInputRef.current;
      if (!input) return;
      input.focus();
      input.select();
    });
    return () => cancelAnimationFrame(id);
  }, [searchOpen, updateSearchMask]);

  const reduceMotion = useReducedMotion();
  const popupMorph = useMotionPrefsStore((state) => state.popupMorph);
  const searchMotion: SearchMotionMode = reduceMotion
    ? "fade"
    : popupMorph
      ? "morph"
      : "slide";
  const morphSearch = searchMotion === "morph";
  const searchBarGrownRef = useRef(false);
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
  if (!searchOpen) searchBarGrownRef.current = false;
  const searchMorphFrom = searchMorphFromRef.current;
  const searchIslandFromButton = {
    ...searchMorphFrom,
    top: searchMorphFrom.top - 62,
    borderRadius: 9,
    opacity: 0,
  };

  const { handlePlayFromSearch, handleNavigateItem } = useSearchActions(
    activeFilter,
    closeSearch,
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
              <SearchInputRow
                morph={morphSearch}
                searchLoading={searchLoading}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                inputRef={searchInputRef}
                onSubmit={() => {
                  submitSearchQuery(searchQuery);
                  runSearchNow();
                }}
              />
            </div>

            <AnimatePresence propagate>
              {(hasSearchQuery || historyItems.length > 0) && (
                <SearchIsland
                  motionMode={searchMotion}
                  key="search-island"
                  from={
                    searchBarGrownRef.current
                      ? SEARCH_ISLAND_FROM_BAR
                      : searchIslandFromButton
                  }
                  exitTo={searchIslandFromButton}
                  className={
                    hasSearchQuery
                      ? "h-[min(500px,calc(100vh-132px))]"
                      : "max-h-[min(480px,calc(100vh-132px))] h-auto"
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
                        <SearchFilterTabs
                          activeFilter={activeFilter}
                          onSelect={setActiveFilter}
                        />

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
                        className="flex-1 min-h-0 flex flex-col"
                      >
                        <SearchHistoryList
                          onSelectQuery={handleSelectHistoryQuery}
                          onPlayTrack={handlePlayFromSearch}
                          onNavigateItem={handleNavigateItem}
                          onScroll={updateSearchMask}
                          scrollRef={searchScrollRef}
                          maskStyle={searchMaskStyle}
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
