import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { EyeCloseLine, PinFill, PinLine, PlaylistFill } from "@mingcute/react";
import {
  CoverCollage,
  pinnedFirst,
  useExternalItems,
  usePlaylistsList,
  useSidebarPrefsStore,
} from "@/features/library";
import { useCachedTracksStore } from "@/features/library/cached";
import {
  useCachedCover,
  useLikesCover,
  useLocalFilesCover,
} from "@/features/library/hooks/useLikesCover";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useTranslation } from "@/languages";
import { Tooltip } from "@/shared/ui";
import DropdownMenu, { type DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import { cn } from "@/shared/lib";
import {
  PinnedItemCover,
  buildPinnedItemMenu,
  pinnedItemHref,
  pinnedItemTooltip,
  playPinnedTrack,
} from "./pinnedSidebarItems";

interface SidebarLibraryItem {
  key: string;
  title: string;
  href?: string;
  onClick?: () => void;
  circle?: boolean;
  cover: ReactNode;
  menu?: DropdownMenuItem[];
  pinned?: boolean;
  addedAt?: string;
}

const JUST_ADDED_MS = 15_000;

function isJustAdded(addedAt: string | undefined): boolean {
  if (!addedAt) return false;
  const at = Date.parse(addedAt);
  return !Number.isNaN(at) && Date.now() - at < JUST_ADDED_MS;
}

function useEnteringKeys(items: SidebarLibraryItem[]): Set<string> {
  const settled = useRef<Set<string> | null>(null);
  if (settled.current === null)
    settled.current = new Set(items.map((item) => item.key));
  const known = settled.current;
  const entering = new Set(
    items
      .filter((item) => !known.has(item.key) && isJustAdded(item.addedAt))
      .map((item) => item.key),
  );
  useEffect(() => {
    const present = new Set(items.map((item) => item.key));
    for (const key of known) if (!present.has(key)) known.delete(key);
    for (const item of items)
      if (!isJustAdded(item.addedAt)) known.add(item.key);
  });
  return entering;
}

function SvgCover({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className="h-full w-full select-none object-cover"
    />
  );
}

function PlaylistCover({ urls, title }: { urls: string[]; title: string }) {
  if (urls.length >= 2)
    return <CoverCollage urls={urls} title={title} className="gap-0" />;
  if (urls.length === 1)
    return (
      <CoverImage
        src={urls[0]}
        alt={title}
        fill
        sizes="40px"
        className="object-cover transition-all duration-300 group-hover:brightness-[1.15]"
        draggable={false}
        unoptimized
      />
    );
  return <PlaylistFill size={20} className="text-border-alpha-33" />;
}

// fades the list edge only on the side that has more to scroll
function useScrollFade() {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ top: false, bottom: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const top = el.scrollTop > 0;
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      setFade((prev) =>
        prev.top === top && prev.bottom === bottom ? prev : { top, bottom },
      );
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const mask = `linear-gradient(to bottom, ${
    fade.top ? "transparent, black 16px" : "black"
  }, ${fade.bottom ? "black calc(100% - 16px), transparent" : "black"})`;

  return { ref, style: { maskImage: mask, WebkitMaskImage: mask } };
}

const PINNED_CUTOUT = {
  maskImage:
    "radial-gradient(circle at 36px 36px, transparent 10px, #000 10.5px)",
  WebkitMaskImage:
    "radial-gradient(circle at 36px 36px, transparent 10px, #000 10.5px)",
};

// 40px covers in the 52px nav panel: 6px from the sides and between covers,
// radius one step under the panel's so the corners nest
function SidebarLibraryList({ items }: { items: SidebarLibraryItem[] }) {
  const { pathname, search } = useLocation();
  const fade = useScrollFade();
  const entering = useEnteringKeys(items);
  const current = pathname + search;
  const [menu, setMenu] = useState<{
    key: string;
    items: DropdownMenuItem[];
    position: { x: number; y: number };
  } | null>(null);

  return (
    <>
      <div className="mx-auto h-px w-[26px] shrink-0 bg-border-alpha-14" />
      <div
        ref={fade.ref}
        style={fade.style}
        data-overlay-scrollbar
        className="min-h-0 overflow-y-auto px-[6px] pt-[12px] pb-[6px]"
      >
        <div className="flex flex-col items-center gap-[6px]">
          {items.map((item) => {
            const tileClass = cn(
              "group relative h-[40px] w-[40px] shrink-0 overflow-hidden bg-border-alpha-14 flex items-center justify-center active:scale-[0.96] transition-transform duration-100",
              item.circle ? "rounded-full" : "rounded-control",
            );
            const handleContextMenu = (event: React.MouseEvent) => {
              if (!item.menu?.length) return;
              event.preventDefault();
              setMenu({
                key: item.key,
                items: item.menu,
                position: { x: event.clientX, y: event.clientY },
              });
            };
            return (
              <Tooltip
                key={item.key}
                content={item.title}
                side="right"
                sideOffset={12}
                disabled={menu !== null}
              >
                <div
                  className={cn(
                    "relative h-[40px] w-[40px] shrink-0",
                    entering.has(item.key) && "sidebar-item-enter",
                  )}
                >
                  {item.href ? (
                    <Link
                      to={item.href}
                      aria-label={item.title}
                      aria-current={item.href === current ? "page" : undefined}
                      draggable={false}
                      onContextMenu={handleContextMenu}
                      style={item.pinned ? PINNED_CUTOUT : undefined}
                      className={tileClass}
                    >
                      {item.cover}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={item.onClick}
                      aria-label={item.title}
                      onContextMenu={handleContextMenu}
                      style={item.pinned ? PINNED_CUTOUT : undefined}
                      className={cn(tileClass, "cursor-pointer border-0 p-0")}
                    >
                      {item.cover}
                    </button>
                  )}
                  {item.pinned ? (
                    <span className="pointer-events-none absolute -right-[4px] -bottom-[4px] flex h-[16px] w-[16px] items-center justify-center rounded-full bg-text-primary text-bg-primary">
                      <PinFill size={10} />
                    </span>
                  ) : null}
                </div>
              </Tooltip>
            );
          })}
        </div>
      </div>
      <DropdownMenu
        trigger={<span />}
        items={menu?.items ?? []}
        open={menu !== null}
        onOpenChange={(open) => (open ? undefined : setMenu(null))}
        position={menu?.position ?? null}
        solid
      />
    </>
  );
}

function byRecent(items: SidebarLibraryItem[]): SidebarLibraryItem[] {
  const time = (item: SidebarLibraryItem) =>
    item.addedAt ? Date.parse(item.addedAt) || 0 : 0;
  return [...items].sort((a, b) => time(b) - time(a));
}

function useSidebarMenus() {
  const { t } = useTranslation();
  const pinnedIds = useSidebarPrefsStore((state) => state.pinnedPlaylistIds);
  const togglePin = useSidebarPrefsStore((state) => state.togglePin);
  const setShowCached = useSidebarPrefsStore((state) => state.setShowCached);
  const setShowLocal = useSidebarPrefsStore((state) => state.setShowLocal);

  const hide = (onClick: () => void): DropdownMenuItem[] => [
    {
      id: "hide",
      label: t("library.sidebar.hide"),
      icon: <EyeCloseLine size={15} />,
      onClick,
    },
  ];

  return {
    pinnedIds,
    cached: hide(() => setShowCached(false)),
    local: hide(() => setShowLocal(false)),
    playlist: (playlistId: string): DropdownMenuItem[] => {
      const pinned = pinnedIds.includes(playlistId);
      return [
        {
          id: "pin",
          label: t(pinned ? "library.sidebar.unpin" : "library.sidebar.pin"),
          icon: pinned ? <PinLine size={15} /> : <PinFill size={15} />,
          onClick: () => togglePin(playlistId),
        },
      ];
    },
  };
}

function OnlineSidebarLibrary() {
  const { t } = useTranslation();
  const likesCover = useLikesCover();
  const cachedSongsCover = useCachedCover();
  const localFilesCover = useLocalFilesCover();
  const cachedInLibrary = useCachedTracksStore((state) => state.visibleOnline);
  const showCached = useSidebarPrefsStore((state) => state.showCached);
  const showLocal = useSidebarPrefsStore((state) => state.showLocal);
  const pinnedOnly = useSidebarPrefsStore((state) => state.pinnedOnly);
  const pinnedItems = useSidebarPrefsStore((state) => state.pinnedItems);
  const unpinItem = useSidebarPrefsStore((state) => state.unpinItem);
  const movePinnedItem = useSidebarPrefsStore((state) => state.movePinnedItem);
  const menus = useSidebarMenus();
  const { data } = usePlaylistsList();
  const { data: savedPlaylists } = useExternalItems("playlist");
  const ownIds = new Set(
    (data?.playlists ?? []).map((playlist) => playlist.id),
  );
  const playlistItems: SidebarLibraryItem[] = [
    ...(data?.playlists ?? []).map((playlist) => ({
      key: `playlist:${playlist.id}`,
      menu: menus.playlist(playlist.id),
      pinned: menus.pinnedIds.includes(playlist.id),
      title: playlist.title,
      href: `/library/playlist?id=${encodeURIComponent(playlist.id)}`,
      addedAt: playlist.updatedAt || playlist.createdAt,
      cover: (
        <PlaylistCover
          urls={
            playlist.coverUrls.length > 0
              ? playlist.coverUrls
              : playlist.coverUrl
                ? [playlist.coverUrl]
                : []
          }
          title={playlist.title}
        />
      ),
    })),
    ...savedPlaylists
      .filter((playlist) => !ownIds.has(playlist.id))
      .map((playlist) => ({
        key: `playlist:${playlist.id}`,
        menu: menus.playlist(playlist.id),
        pinned: menus.pinnedIds.includes(playlist.id),
        title: playlist.title,
        href: playlist.href,
        addedAt: playlist.addedAt,
        cover: (
          <PlaylistCover
            urls={playlist.imageUrl ? [playlist.imageUrl] : []}
            title={playlist.title}
          />
        ),
      })),
  ];
  const playlists = pinnedFirst(
    byRecent(playlistItems),
    menus.pinnedIds,
    (item) => item.key.slice("playlist:".length),
  ).filter((item) => !pinnedOnly || item.pinned);

  const pinnedPlaylists = playlists.filter((item) => item.pinned);
  const unpinnedPlaylists = playlists.filter((item) => !item.pinned);

  const pinnedSidebarEntries: SidebarLibraryItem[] = pinnedItems.map(
    (item, index) => ({
      key: item.key,
      title: pinnedItemTooltip(item),
      href: pinnedItemHref(item),
      onClick: item.kind === "track" ? () => playPinnedTrack(item) : undefined,
      circle: item.kind === "artist",
      pinned: true,
      cover: <PinnedItemCover item={item} />,
      menu: buildPinnedItemMenu(item, index, pinnedItems.length, {
        t,
        unpinItem,
        movePinnedItem,
      }),
    }),
  );

  const items: SidebarLibraryItem[] = [
    {
      key: "likes",
      title: t("library.liked_songs"),
      href: "/library/playlist?id=likes",
      cover: <SvgCover src={likesCover} />,
    },
    ...(cachedInLibrary && showCached
      ? [
          {
            key: "cached",
            title: t("library.cached.title"),
            href: "/library/cached",
            cover: <SvgCover src={cachedSongsCover} />,
            menu: menus.cached,
          },
        ]
      : []),
    ...(showLocal
      ? [
          {
            key: "local",
            title: t("library.local.title"),
            href: "/library/local",
            cover: <SvgCover src={localFilesCover} />,
            menu: menus.local,
          },
        ]
      : []),
    ...pinnedPlaylists,
    ...pinnedSidebarEntries,
    ...unpinnedPlaylists,
  ];

  return <SidebarLibraryList items={items} />;
}

/** Library shortcuts under the nav group, same set and order as the library page. */
export function SidebarLibrary() {
  return <OnlineSidebarLibrary />;
}
