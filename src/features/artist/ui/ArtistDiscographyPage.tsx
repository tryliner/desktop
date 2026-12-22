import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AddLine,
  ArrowLeftLine,
  CloseCircleFill,
  DiscLine,
  More1Fill,
  OpenDoorLine,
  PlayFill,
  Refresh1Line,
  Search2Line,
} from "@mingcute/react";
import CoverImage from "@/features/covers/ui/CoverImage";
import {
  fetchCollection,
  prefetchCollection,
} from "@/features/collection/hooks/useCollection";
import {
  collectionPath,
  collectionPreviewState,
} from "@/features/collection/lib/collectionPreview";
import { playerEngine } from "@/features/player";
import { useSongMenuItems } from "@/features/player/hooks/useSongMenuItems";
import { useTranslation } from "@/languages";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { cn, usePageBackdrop } from "@/shared/lib";
import {
  Button,
  DropdownMenu,
  ExplicitBadge,
  HERO_BUTTON_CLASS,
  HERO_GLASS_BUTTON_CLASS,
  HERO_GLASS_CLASS,
  ListPanel,
  MenuSelect,
  showToast,
  TextInput,
  type DropdownMenuItem,
} from "@/shared/ui";
import {
  countDiscographyByType,
  filterAndSortDiscography,
  useArtistDiscography,
  type DiscographyFilter,
  type DiscographyReleaseItem,
  type DiscographySort,
} from "../hooks/useArtistDiscography";

const VALID_FILTERS = new Set<DiscographyFilter>([
  "all",
  "album",
  "ep",
  "single",
]);
const VALID_SORTS = new Set<DiscographySort>(["newest", "oldest", "title"]);

function DiscographyCard({
  item,
  artistName,
}: {
  item: DiscographyReleaseItem;
  artistName: string;
}) {
  const { t } = useTranslation();
  const navigate = useStableNavigate();
  const [busyAction, setBusyAction] = useState<"play" | "queue" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const typeLabel =
    item.releaseType === "album"
      ? t("artist.release_type_album")
      : item.releaseType === "ep"
        ? t("artist.release_type_ep")
        : t("artist.release_type_single");

  const path = collectionPath("album", item.id);
  const preview = useMemo(
    () =>
      collectionPreviewState({
        coverUrl: item.coverUrl,
        title: item.title,
        subtitle: artistName || item.releaseDate,
      }),
    [artistName, item.coverUrl, item.releaseDate, item.title],
  );

  const openReleasePage = useCallback(() => {
    navigate(path, preview);
  }, [navigate, path, preview]);

  const playRelease = useCallback(async () => {
    if (busyAction) return;
    setBusyAction("play");
    playerEngine.primeUserGesture();
    try {
      const collection = await fetchCollection("album", item.id);
      if (!collection.tracks.length) {
        showToast(t("collection.not_found"), "error");
        return;
      }
      playerEngine.clearQueue();
      void playerEngine.playTrack(
        collection.tracks[0],
        collection.tracks,
        `album:${item.id}`,
        collection.coverUrl || item.coverUrl,
      );
    } catch {
      showToast(t("collection.not_found"), "error");
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, item.coverUrl, item.id, t]);

  const queueRelease = useCallback(async () => {
    if (busyAction) return;
    setBusyAction("queue");
    try {
      const collection = await fetchCollection("album", item.id);
      if (!collection.tracks.length) {
        showToast(t("collection.not_found"), "error");
        return;
      }
      for (const track of collection.tracks) {
        playerEngine.addToQueue(track);
      }
      showToast(t("collection.added_to_queue"), "checkmark", {
        description: `${item.title} (${collection.tracks.length})`,
      });
    } catch {
      showToast(t("collection.not_found"), "error");
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, item.id, item.title, t]);

  const baseMenuItems = useSongMenuItems({
    id: item.id,
    title: item.title,
    artists: artistName,
    coverUrl: item.coverUrl,
    searchType: "album",
    totalTracks: item.totalTracks,
  });

  const menuItems = useMemo<DropdownMenuItem[]>(
    () => [
      {
        id: "open-release",
        label: t("artist.open_release"),
        icon: <OpenDoorLine size={15} />,
        onClick: openReleasePage,
      },
      {
        id: "play-release",
        label: t("artist.play"),
        icon: <PlayFill size={15} />,
        onClick: () => void playRelease(),
      },
      {
        id: "queue-release",
        label: t("common.add_to_queue"),
        icon: <AddLine size={15} />,
        onClick: () => void queueRelease(),
      },
      ...baseMenuItems,
    ],
    [baseMenuItems, openReleasePage, playRelease, queueRelease, t],
  );

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuPosition({ x: e.clientX, y: e.clientY });
    setMenuOpen(true);
  }, []);

  const handleMenuOpenChange = useCallback((open: boolean) => {
    setMenuOpen(open);
    if (!open) setMenuPosition(null);
  }, []);

  return (
    <div
      onContextMenu={handleContextMenu}
      className="group relative flex flex-col gap-[8px]"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-control bg-border-alpha-14">
        <Link
          to={path}
          state={preview}
          onPointerDown={() => prefetchCollection("album", item.id)}
          className="block h-full w-full"
        >
          {item.coverUrl ? (
            <CoverImage
              src={item.coverUrl}
              alt={item.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 18vw"
              className="object-cover transition-all duration-300 group-hover:scale-[1.03] group-hover:brightness-[0.88]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-tertiary">
              <DiscLine size={36} />
            </div>
          )}
        </Link>

        <div className="pointer-events-none absolute inset-x-[8px] bottom-[8px] flex items-center justify-between gap-[6px] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void playRelease();
            }}
            aria-label={`${t("artist.play")} ${item.title}`}
            title={t("artist.play")}
            className="pointer-events-auto flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border-0 bg-text-primary text-bg-canvas shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-transform duration-150 hover:scale-[1.05] active:scale-[0.95] disabled:opacity-60"
          >
            {busyAction === "play" ? (
              <span className="h-[15px] w-[15px] animate-spin rounded-full border-[2px] border-current border-t-transparent" />
            ) : (
              <PlayFill size={17} className="translate-x-[1px]" />
            )}
          </button>

          <div className="pointer-events-auto flex items-center gap-[4px]">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void queueRelease();
              }}
              aria-label={t("common.add_to_queue")}
              title={t("common.add_to_queue")}
              className="flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/80 active:scale-[0.95] disabled:opacity-60"
            >
              {busyAction === "queue" ? (
                <span className="h-[12px] w-[12px] animate-spin rounded-full border-[2px] border-current border-t-transparent" />
              ) : (
                <AddLine size={15} />
              )}
            </button>

            <DropdownMenu
              trigger={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  aria-label={t("common.more_options")}
                  title={t("common.more_options")}
                  className="flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/80 active:scale-[0.95]"
                >
                  <More1Fill size={16} />
                </button>
              }
              items={menuItems}
              open={menuOpen}
              onOpenChange={handleMenuOpenChange}
              position={menuPosition}
            />
          </div>
        </div>
      </div>

      <Link
        to={path}
        state={preview}
        onPointerDown={() => prefetchCollection("album", item.id)}
        className="flex flex-col gap-[2px] no-underline"
      >
        <span className="truncate text-label font-[500] text-text-primary transition-colors group-hover:text-text-primary">
          {item.title}
        </span>
        <span className="flex items-center gap-[5px] truncate text-body text-text-tertiary">
          {item.explicit && <ExplicitBadge />}
          <span>{typeLabel}</span>
          {(item.releaseDate || item.year) && (
            <>
              <span
                className="h-[3px] w-[3px] shrink-0 rounded-full bg-text-tertiary/40"
                aria-hidden
              />
              <span>{item.releaseDate || item.year}</span>
            </>
          )}
          {item.totalTracks ? (
            <>
              <span
                className="h-[3px] w-[3px] shrink-0 rounded-full bg-text-tertiary/40"
                aria-hidden
              />
              <span>{t("common.tracks", { count: item.totalTracks })}</span>
            </>
          ) : null}
        </span>
      </Link>
    </div>
  );
}

function DiscographySkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(175px,1fr))] gap-x-[18px] gap-y-[24px]">
      {Array.from({ length: 10 }).map((_, idx) => (
        <div key={idx} className="flex flex-col gap-[8px]">
          <div className="skeleton-shimmer aspect-square w-full rounded-control" />
          <div className="skeleton-shimmer h-[15px] w-[75%] rounded-[4px]" />
          <div className="skeleton-shimmer h-[12px] w-[50%] rounded-[4px]" />
        </div>
      ))}
    </div>
  );
}

function ArtistDiscographyContent() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const id = searchParams.get("id");
  const decodedId = id ? decodeURIComponent(id) : null;

  const initialFilterParam = searchParams.get(
    "filter",
  ) as DiscographyFilter | null;
  const initialSortParam = searchParams.get("sort") as DiscographySort | null;

  const [filter, setFilter] = useState<DiscographyFilter>(
    initialFilterParam && VALID_FILTERS.has(initialFilterParam)
      ? initialFilterParam
      : "all",
  );
  const [sort, setSort] = useState<DiscographySort>(
    initialSortParam && VALID_SORTS.has(initialSortParam)
      ? initialSortParam
      : "newest",
  );
  const [query, setQuery] = useState("");

  useEffect(() => {
    const param = searchParams.get("filter") as DiscographyFilter | null;
    if (param && VALID_FILTERS.has(param)) {
      setFilter(param);
    }
  }, [searchParams]);

  const { data, loading, loadingMore, error, retry } =
    useArtistDiscography(decodedId);

  usePageBackdrop(data?.artistCoverUrl);

  const counts = useMemo(
    () => countDiscographyByType(data?.items ?? []),
    [data?.items],
  );

  const visibleItems = useMemo(
    () => filterAndSortDiscography(data?.items ?? [], filter, sort, query),
    [data?.items, filter, sort, query],
  );

  const handleFilterChange = (next: DiscographyFilter) => {
    setFilter(next);
    if (decodedId) {
      const nextParams = new URLSearchParams(searchParams);
      if (next === "all") nextParams.delete("filter");
      else nextParams.set("filter", next);
      setSearchParams(nextParams, { replace: true });
    }
  };

  const handleSortChange = (next: string) => {
    if (!VALID_SORTS.has(next as DiscographySort)) return;
    setSort(next as DiscographySort);
  };

  if (!decodedId) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <span className="text-text-secondary">
          {t("artist.artist_not_found")}
        </span>
      </div>
    );
  }

  const filterTabs: Array<{ id: DiscographyFilter; label: string }> = [
    { id: "all", label: t("common.all") },
    { id: "album", label: t("artist.albums") },
    { id: "ep", label: t("artist.eps") },
    { id: "single", label: t("artist.singles") },
  ];

  const sortOptions = [
    { value: "newest", label: t("artist.sort_newest") },
    { value: "oldest", label: t("artist.sort_oldest") },
    { value: "title", label: t("artist.sort_title") },
  ];

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      <div
        data-no-window-drag
        className="relative z-10 box-border flex h-full w-full min-h-0 flex-col overflow-x-hidden overflow-y-auto overscroll-contain pt-(--page-inset-top) pb-(--page-inset-bottom)"
      >
        <div className="shrink-0 pl-[16px] pr-[12px] pt-[8px]">
          <div className="flex flex-wrap items-center justify-between gap-[16px] pb-[18px]">
            <div className="flex min-w-0 items-center gap-[14px]">
              <Link
                to={`/artist?id=${encodeURIComponent(decodedId)}`}
                aria-label={t("common.back")}
                className={cn(
                  "flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full text-text-primary no-underline transition-colors",
                  HERO_GLASS_CLASS,
                  HERO_GLASS_BUTTON_CLASS,
                )}
              >
                <ArrowLeftLine size={20} />
              </Link>

              {data?.artistCoverUrl ? (
                <Link
                  to={`/artist?id=${encodeURIComponent(decodedId)}`}
                  className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-full bg-border-alpha-14"
                >
                  <CoverImage
                    src={data.artistCoverUrl}
                    alt={data.artistName}
                    fill
                    sizes="52px"
                    className="object-cover"
                  />
                </Link>
              ) : null}

              <div className="flex min-w-0 flex-col gap-[2px]">
                {data?.artistName && (
                  <Link
                    to={`/artist?id=${encodeURIComponent(decodedId)}`}
                    className="truncate text-body font-[500] text-text-secondary no-underline transition-colors hover:text-text-primary"
                  >
                    {data.artistName}
                  </Link>
                )}
                <div className="flex flex-wrap items-center gap-[10px]">
                  <h1 className="font-roboto-flex-heading m-0 text-[34px] leading-[1.08] tracking-[-0.02em] text-text-primary">
                    {t("artist.discography")}
                  </h1>
                  {data && (
                    <span className="rounded-full bg-fill px-[10px] py-[3px] text-caption font-[500] text-text-secondary tabular-nums">
                      {t("artist.discography_release_count", {
                        count: data.items.length,
                      })}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {loadingMore && (
              <div
                className={cn(
                  "inline-flex items-center gap-[8px] rounded-full px-[12px] py-[6px] text-caption font-[500] text-text-secondary",
                  HERO_GLASS_CLASS,
                )}
              >
                <span className="h-[12px] w-[12px] animate-spin rounded-full border-[2px] border-text-tertiary border-t-text-primary" />
                <span>
                  {t("artist.discography_loading_more", {
                    count: data?.items.length ?? 0,
                  })}
                </span>
              </div>
            )}
          </div>

          {error && (
            <div className="mb-[14px] flex flex-wrap items-center justify-between gap-[10px] rounded-item border border-red-500/25 bg-red-500/10 px-[14px] py-[10px] text-body text-text-primary">
              <span>{t("artist.discography_load_failed")}</span>
              <Button
                variant="secondary"
                onClick={retry}
                className="!h-[32px] !rounded-control px-[12px] text-caption"
              >
                <Refresh1Line size={14} />
                <span>{t("offline.try_again")}</span>
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-[10px] pb-[14px]">
            <div
              role="tablist"
              aria-label={t("artist.discography_filter")}
              className="inline-flex flex-wrap items-center gap-[6px]"
            >
              {filterTabs.map((tab) => {
                const active = filter === tab.id;
                const count = counts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleFilterChange(tab.id)}
                    className={cn(
                      "inline-flex h-[34px] cursor-pointer items-center gap-[6px] rounded-full border-0 px-[14px] text-body font-[500] transition-colors",
                      active
                        ? "bg-text-primary text-bg-canvas"
                        : cn(
                            HERO_GLASS_CLASS,
                            "text-text-secondary hover:bg-fill-hover hover:text-text-primary",
                          ),
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        "text-caption tabular-nums",
                        active ? "opacity-75" : "text-text-tertiary",
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-[8px]">
              <div className="w-[210px]">
                <TextInput
                  size="sm"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("artist.discography_search_placeholder")}
                  icon={<Search2Line size={15} />}
                  rightSlot={
                    query ? (
                      <button
                        type="button"
                        onClick={() => setQuery("")}
                        aria-label={t("common.clear_recent")}
                        className="flex cursor-pointer items-center justify-center border-none bg-transparent p-0 text-text-tertiary hover:text-text-primary"
                      >
                        <CloseCircleFill size={15} />
                      </button>
                    ) : null
                  }
                  className={cn(
                    "!h-[36px] rounded-control !border-transparent text-body",
                    HERO_GLASS_CLASS,
                  )}
                />
              </div>

              <div className="min-w-[160px]">
                <MenuSelect
                  value={sort}
                  onChange={handleSortChange}
                  options={sortOptions}
                  aria-label={t("artist.discography_sort")}
                  className={cn(HERO_GLASS_CLASS, "!h-[36px]")}
                />
              </div>
            </div>
          </div>
        </div>

        <ListPanel>
          {loading && !data ? (
            <DiscographySkeleton />
          ) : visibleItems.length > 0 ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(175px,1fr))] gap-x-[18px] gap-y-[24px]">
              {visibleItems.map((item) => (
                <DiscographyCard
                  key={item.id}
                  item={item}
                  artistName={data?.artistName ?? ""}
                />
              ))}
            </div>
          ) : (
            <div className="flex min-h-[40vh] flex-col items-center justify-center gap-[10px] text-center">
              <DiscLine size={38} className="text-border-alpha-33" />
              <p className="m-0 text-title font-[500] text-text-primary">
                {t("artist.discography_empty")}
              </p>
              {(filter !== "all" || query) && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    handleFilterChange("all");
                    setQuery("");
                  }}
                  className={cn(
                    HERO_BUTTON_CLASS,
                    HERO_GLASS_BUTTON_CLASS,
                    "!h-[36px] px-[16px]",
                  )}
                >
                  {t("artist.discography_reset_filters")}
                </Button>
              )}
            </div>
          )}
        </ListPanel>
      </div>
    </div>
  );
}

export default function ArtistDiscographyPage() {
  return (
    <Suspense
      fallback={
        <div className="p-[24px]">
          <DiscographySkeleton />
        </div>
      }
    >
      <ArtistDiscographyContent />
    </Suspense>
  );
}
