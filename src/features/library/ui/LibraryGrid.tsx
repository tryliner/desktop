import { useMemo, useState, useCallback } from "react";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import AlbumCard from "@/features/collection/ui/AlbumCard";
import { openRelease } from "@/features/collection/lib/openRelease";
import { collectionPreviewState } from "@/features/collection/lib/collectionPreview";
import { prefetchCollection } from "@/features/collection/hooks/useCollection";
import PlaylistCard from "./PlaylistCard";
import SourceBadge from "./SourceBadge";
import { PinFill, PinLine } from "@mingcute/react";
import { useSidebarPrefsStore } from "../store/sidebarPrefsStore";
import CoverImage from "@/features/covers/ui/CoverImage";
import DropdownMenu, { type DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import type {
  LibraryItemViewModel,
  LibraryTab,
  LibraryViewMode,
} from "../types";
import { useTranslation } from "@/languages";
import { useModalStore } from "../store/modalStore";
import { LuGlobe, LuLock, LuTrash2 } from "react-icons/lu";
import { usePlaylistVisibility } from "../hooks/usePlaylistVisibility";
import {
  usePlaylistDragReorder,
  type PlaylistDragHandlers,
} from "../hooks/usePlaylistDragReorder";
import { GrabberIcon } from "@/shared/ui";
import { More2Fill, PlaylistFill, AddLine, Search3Fill } from "@mingcute/react";

function collectionLink(item: LibraryItemViewModel) {
  const kind =
    item.kind === "album" || item.kind === "playlist" ? item.kind : null;
  if (!kind || !item.href.startsWith("/collection?")) {
    return { state: undefined, prefetch: undefined };
  }
  return {
    state: collectionPreviewState({
      coverUrl: item.imageUrl || undefined,
      title: item.title,
      subtitle: item.subtitle,
    }),
    prefetch: () => prefetchCollection(kind, item.id),
  };
}

function LoadingSkeletonGrid({ circle = false }: { circle?: boolean }) {
  return (
    <div className="flex flex-col gap-[8px]">
      <div
        className={`aspect-square w-full animate-pulse bg-border-alpha-14 ${
          circle ? "rounded-full" : "rounded-control"
        }`}
      />
      <div className="h-[13px] w-[78%] animate-pulse rounded bg-border-alpha-33" />
      <div className="h-[11px] w-[56%] animate-pulse rounded bg-border-alpha-14" />
    </div>
  );
}

function LoadingSkeletonList() {
  return (
    <div className="flex items-center gap-[14px] p-[8px] rounded-lg">
      <div className="h-[48px] w-[48px] shrink-0 animate-pulse rounded-control bg-border-alpha-14" />
      <div className="flex flex-col gap-[6px] flex-1">
        <div className="h-[14px] w-[35%] animate-pulse rounded bg-border-alpha-33" />
        <div className="h-[12px] w-[20%] animate-pulse rounded bg-border-alpha-14" />
      </div>
    </div>
  );
}

export function LibraryGridSkeleton({
  viewMode = "grid",
  count = 12,
}: {
  viewMode?: LibraryViewMode;
  count?: number;
}) {
  if (viewMode === "list") {
    return (
      <div className="flex flex-col gap-[4px] pb-[24px] -mx-[8px]">
        {Array.from({ length: count }, (_, index) => (
          <LoadingSkeletonList key={index} />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(165px,1fr))] gap-[24px] pb-[24px]">
      {Array.from({ length: count }, (_, index) => (
        <LoadingSkeletonGrid key={index} />
      ))}
    </div>
  );
}

function useItemMenuItems(item: LibraryItemViewModel): DropdownMenuItem[] {
  const { t } = useTranslation();
  const { changeVisibility } = usePlaylistVisibility();
  const pinned = useSidebarPrefsStore((state) =>
    state.pinnedPlaylistIds.includes(item.id),
  );
  const togglePin = useSidebarPrefsStore((state) => state.togglePin);
  return useMemo(() => {
    if (item.source) return [];
    const entityType =
      item.kind === "artist"
        ? "artist"
        : item.kind === "album"
          ? "album"
          : "playlist";
    // only the user's own playlists carry a visibility (LibraryPage sets it)
    const visibility: DropdownMenuItem[] =
      item.kind === "playlist" && item.isPublic !== undefined
        ? [
            {
              id: "visibility",
              label: t(
                item.isPublic
                  ? "playlist.make_private"
                  : "playlist.make_public",
              ),
              icon: item.isPublic ? (
                <LuLock size={15} />
              ) : (
                <LuGlobe size={15} />
              ),
              onClick: () => void changeVisibility(item.id, !item.isPublic),
            },
          ]
        : [];
    const pin: DropdownMenuItem[] =
      item.kind === "playlist" && item.isOwned
        ? [
            {
              id: "pin",
              label: t(
                pinned ? "library.sidebar.unpin" : "library.sidebar.pin",
              ),
              icon: pinned ? <PinLine size={15} /> : <PinFill size={15} />,
              onClick: () => togglePin(item.id),
            },
          ]
        : [];
    return [
      ...pin,
      ...visibility,
      {
        id: "remove-from-library",
        label: t("common.remove_from_library"),
        icon: <LuTrash2 size={15} />,
        danger: true,
        onClick: () => {
          useModalStore.getState().openRemoveFromLibrary({
            id: item.id,
            title: item.title,
            coverUrl: item.imageUrl,
            type: entityType,
            subtitle: item.subtitle,
            isOwned:
              item.isOwned ??
              (item.kind === "playlist"
                ? item.href.startsWith("/library/playlist")
                : false),
          });
        },
      },
    ];
  }, [
    item.id,
    item.title,
    item.imageUrl,
    item.subtitle,
    item.kind,
    item.isOwned,
    item.source,
    item.href,
    item.isPublic,
    changeVisibility,
    pinned,
    togglePin,
    t,
  ]);
}

function ItemBadge({ item }: { item: LibraryItemViewModel }) {
  const pinned = useSidebarPrefsStore((state) =>
    state.pinnedPlaylistIds.includes(item.id),
  );
  if (item.source) return <SourceBadge source={item.source} />;
  if (pinned && item.kind === "playlist") {
    return <PinFill size={12} className="shrink-0 text-text-tertiary" />;
  }
  return null;
}

function LibraryItemCard({
  item,
  allowDrag = false,
}: {
  item: LibraryItemViewModel;
  allowDrag?: boolean;
}) {
  const menuItems = useItemMenuItems(item);
  const link = collectionLink(item);

  if (item.kind === "album") {
    return (
      <AlbumCard
        id={item.id}
        title={item.title}
        coverUrl={item.imageUrl}
        trackCount={item.trackCount}
        subtitle={item.subtitle || undefined}
        badge={<ItemBadge item={item} />}
        menuItems={menuItems}
      />
    );
  }

  return (
    <PlaylistCard
      title={item.title}
      author={item.subtitle}
      imageUrl={item.imageUrl}
      coverUrls={item.coverUrls}
      variant={item.kind === "artist" ? "artist" : "playlist"}
      href={item.href}
      linkState={link.state}
      onPointerDown={link.prefetch}
      badge={<ItemBadge item={item} />}
      menuItems={menuItems}
      allowDrag={allowDrag}
    />
  );
}

function LibraryItemRow({
  item,
  drag,
}: {
  item: LibraryItemViewModel;
  drag?: PlaylistDragHandlers;
}) {
  const menuItems = useItemMenuItems(item);
  const link = collectionLink(item);
  const navigate = useStableNavigate();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (menuItems.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      setMenuPosition({ x: e.clientX, y: e.clientY });
      setMenuOpen(true);
    },
    [menuItems],
  );

  return (
    <div
      draggable={drag?.draggable ?? false}
      onDragStart={drag?.onDragStart}
      onDragOver={drag?.onDragOver}
      onDragLeave={drag?.onDragLeave}
      onDrop={drag?.onDrop}
      onDragEnd={drag?.onDragEnd}
      data-playlist-drag-id={drag?.draggable ? item.id : undefined}
      data-dragging={drag?.isDragging ? "true" : undefined}
      data-drop-edge={drag?.dropEdge ?? undefined}
      onContextMenu={handleContextMenu}
      onPointerDown={link.prefetch}
      onClick={() => {
        const open = () => navigate(item.href, link.state);
        if (item.kind !== "album" || !item.href.startsWith("/collection?")) {
          open();
          return;
        }
        void openRelease(item.id, open, { trackCount: item.trackCount });
      }}
      className={`group/row relative w-full flex items-center justify-between rounded-control p-[8px] outline-none transition-all duration-150 ease-out cursor-pointer hover:bg-border-alpha-14 select-none ${
        drag?.isDragging ? "opacity-45 scale-[0.99] cursor-grabbing" : ""
      } ${drag?.dropEdge ? "bg-border-alpha-14 ring-1 ring-accent-brand-text/60" : ""}`}
    >
      {drag?.dropEdge && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-[8px] right-[8px] h-[2px] rounded-full bg-accent-brand-text ${
            drag.dropEdge === "before" ? "-top-[3px]" : "-bottom-[3px]"
          }`}
        />
      )}
      <div className="flex items-center gap-[16px] min-w-0">
        <div
          className={`relative h-[48px] w-[48px] shrink-0 overflow-hidden bg-border-alpha-14 ${
            item.kind === "artist" ? "rounded-full" : "rounded-control"
          }`}
        >
          {item.imageUrl ? (
            <CoverImage
              src={item.imageUrl}
              alt={item.title}
              fill
              sizes="48px"
              placeholder="blur"
              blurDataURL="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0OCIgaGVpZ2h0PSI0OCI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4IiBmaWxsPSIjMTIxMjEyIi8+PC9zdmc+"
              className="object-cover pointer-events-none"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-text-tertiary">
              <PlaylistFill size={20} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex flex-col gap-[2px]">
          <h3
            className="m-0 max-w-[min(52vw,560px)] overflow-hidden text-ellipsis whitespace-nowrap text-[16px] leading-[1.2] text-text-primary"
            style={{
              fontWeight: 400,
            }}
            title={item.title}
          >
            {item.title}
          </h3>
          <p
            className="m-0 flex min-w-0 items-center text-title leading-[1.2] overflow-hidden text-text-secondary"
            style={{
              fontWeight: 350,
            }}
          >
            <span className="flex min-w-0 items-center gap-[6px]">
              <SourceBadge source={item.source} size="md" />
              <span className="truncate">{item.subtitle}</span>
            </span>
          </p>
        </div>
      </div>

      <div className="flex items-center shrink-0 ml-[16px] gap-[16px]">
        {item.trackCount !== undefined && (
          <span
            className="text-label text-text-tertiary"
            style={{
              fontWeight: 400,
            }}
          >
            {item.trackCount === 1
              ? `1 ${t("library.track")}`
              : `${item.trackCount.toLocaleString()} ${t("library.tracks")}`}
          </span>
        )}

        {drag?.draggable && (
          <span
            title={t("library.drag_playlist_hint")}
            className="flex items-center text-text-tertiary opacity-0 transition-opacity duration-150 group-hover/row:opacity-65 hover:!opacity-100 cursor-grab active:cursor-grabbing"
          >
            <GrabberIcon size={14} />
          </span>
        )}

        {menuItems.length > 0 && (
          <DropdownMenu
            trigger={
              <button
                type="button"
                aria-label={t("common.more_options")}
                className="rounded-control bg-transparent border-0 p-0 text-text-primary transition-all duration-200 active:scale-[0.96] flex items-center justify-center cursor-pointer opacity-70 hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(!menuOpen);
                }}
              >
                <More2Fill size={22} />
              </button>
            }
            items={menuItems}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            position={menuPosition}
          />
        )}
      </div>
    </div>
  );
}

function EmptyLibraryState({
  activeTab,
  hasSearchQuery,
}: {
  activeTab: LibraryTab;
  hasSearchQuery: boolean;
}) {
  const { t } = useTranslation();

  if (hasSearchQuery) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-[6px] text-center px-[20px]">
        <h3 className="m-0 text-[17px] font-[500] text-text-primary">
          {t("common.no_results")}
        </h3>
        <p className="m-0 text-body text-text-tertiary max-w-[320px]">
          {t("common.try_another_search_clear")}
        </p>
      </div>
    );
  }

  if (activeTab === "playlists" || activeTab === "all") {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-[14px] text-center px-[20px]">
        <div className="flex flex-col gap-[6px] max-w-[360px]">
          <h3 className="m-0 text-heading font-[500] text-text-primary">
            {t("library.no_playlists_title")}
          </h3>
          <p className="m-0 text-body text-text-tertiary leading-relaxed">
            {t("library.no_playlists_desc")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => useModalStore.getState().openCreatePlaylist()}
          className="inline-flex items-center gap-[6px] !h-[36px] rounded-lg px-[16px] text-body font-[500] bg-btn-primary-bg text-btn-primary-text hover:opacity-90 active:scale-[0.96] transition-all border-0 cursor-pointer mt-[2px]"
        >
          <AddLine size={16} />
          <span>{t("library.create_playlist")}</span>
        </button>
      </div>
    );
  }

  if (activeTab === "albums") {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-[14px] text-center px-[20px]">
        <div className="flex flex-col gap-[6px] max-w-[360px]">
          <h3 className="m-0 text-heading font-[500] text-text-primary">
            {t("library.no_albums_title")}
          </h3>
          <p className="m-0 text-body text-text-tertiary leading-relaxed">
            {t("library.no_albums_desc")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => useModalStore.getState().openSearch()}
          className="inline-flex items-center gap-[6px] !h-[36px] rounded-lg px-[16px] text-body font-[500] bg-bg-elevated border border-border-primary text-text-primary hover:bg-border-alpha-14 active:scale-[0.96] transition-all cursor-pointer mt-[2px]"
        >
          <Search3Fill size={15} />
          <span>{t("library.search_music")}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-[14px] text-center px-[20px]">
      <div className="flex flex-col gap-[6px] max-w-[360px]">
        <h3 className="m-0 text-heading font-[500] text-text-primary">
          {t("library.no_artists_title")}
        </h3>
        <p className="m-0 text-body text-text-tertiary leading-relaxed">
          {t("library.no_artists_desc")}
        </p>
      </div>
      <button
        type="button"
        onClick={() => useModalStore.getState().openSearch()}
        className="inline-flex items-center gap-[6px] !h-[36px] rounded-lg px-[16px] text-body font-[500] bg-bg-elevated border border-border-primary text-text-primary hover:bg-border-alpha-14 active:scale-[0.96] transition-all cursor-pointer mt-[2px]"
      >
        <Search3Fill size={15} />
        <span>{t("library.search_music")}</span>
      </button>
    </div>
  );
}

interface LibraryGridProps {
  items: LibraryItemViewModel[];
  loadingMore: boolean;
  hasMore: boolean;
  hasSearchQuery: boolean;
  activeTab: LibraryTab;
  viewMode?: LibraryViewMode;
  sentinelRef: (node: HTMLDivElement | null) => void;
  prependNode?: React.ReactNode;
  prependNodes?: React.ReactNode[];
  onReorderPlaylist?: (fromId: string, toId: string) => void;
}

export default function LibraryGrid({
  items,
  loadingMore,
  hasMore,
  hasSearchQuery,
  activeTab,
  viewMode = "grid",
  sentinelRef,
  prependNode,
  prependNodes,
  onReorderPlaylist,
}: LibraryGridProps) {
  const prepends = useMemo(() => {
    if (prependNodes && prependNodes.length > 0) return prependNodes;
    if (prependNode) return [prependNode];
    return [];
  }, [prependNode, prependNodes]);

  const canReorder =
    (activeTab === "all" || activeTab === "playlists") &&
    !hasSearchQuery &&
    Boolean(onReorderPlaylist);
  const { getHandlers } = usePlaylistDragReorder(
    items,
    canReorder,
    onReorderPlaylist,
  );

  if (items.length === 0 && prepends.length === 0) {
    return (
      <EmptyLibraryState
        activeTab={activeTab}
        hasSearchQuery={hasSearchQuery}
      />
    );
  }

  if (viewMode === "list") {
    return (
      <div className="flex flex-col gap-[4px] pb-[24px] -mx-[8px]">
        {prepends.map((node, index) => (
          <div key={`prepend-${index}`} className="w-full">
            {node}
          </div>
        ))}
        {items.map((item) => (
          <LibraryItemRow
            key={`${item.kind}:${item.id}`}
            item={item}
            drag={getHandlers(item)}
          />
        ))}

        {loadingMore
          ? Array.from({ length: 4 }, (_, index) => (
              <LoadingSkeletonList key={`loader-${index}`} />
            ))
          : null}

        {hasMore ? <div ref={sentinelRef} className="h-[2px] w-full" /> : null}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(165px,1fr))] gap-[24px] pb-[24px]">
      {prepends.map((node, index) => (
        <div
          key={`prepend-${index}`}
          className="w-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          {node}
        </div>
      ))}
      {items.map((item) => {
        const drag = getHandlers(item);
        return (
          <div
            key={`${item.kind}:${item.id}`}
            draggable={drag.draggable}
            onDragStart={drag.onDragStart}
            onDragOver={drag.onDragOver}
            onDragLeave={drag.onDragLeave}
            onDrop={drag.onDrop}
            onDragEnd={drag.onDragEnd}
            data-playlist-drag-id={drag.draggable ? item.id : undefined}
            data-dragging={drag.isDragging ? "true" : undefined}
            data-drop-edge={drag.dropEdge ?? undefined}
            className={`relative w-full rounded-control transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              drag.draggable ? "select-none" : ""
            } ${drag.isDragging ? "opacity-45 scale-[0.97]" : ""} ${
              drag.dropEdge
                ? "ring-2 ring-accent-brand-text/70 ring-offset-2 ring-offset-bg-primary"
                : ""
            }`}
          >
            {drag.dropEdge && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 bottom-0 w-[3px] rounded-full bg-accent-brand-text ${
                  drag.dropEdge === "before"
                    ? "-left-[13.5px]"
                    : "-right-[13.5px]"
                }`}
              />
            )}
            <LibraryItemCard item={item} allowDrag={drag.draggable} />
          </div>
        );
      })}

      {loadingMore
        ? Array.from({ length: 6 }, (_, index) => (
            <div key={`loader-${index}`} className="w-full">
              <LoadingSkeletonGrid circle={items[index]?.kind === "artist"} />
            </div>
          ))
        : null}

      {hasMore ? <div ref={sentinelRef} className="h-[2px] w-full" /> : null}
    </div>
  );
}
