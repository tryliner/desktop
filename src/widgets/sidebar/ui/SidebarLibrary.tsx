import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { EyeCloseLine, PinFill, PinLine, PlaylistFill } from "@mingcute/react";
import {
  CoverCollage,
  pinnedFirst,
  usePlaylistsList,
  useSidebarPrefsStore,
} from "@/features/library";
import { useCachedTracksStore } from "@/features/library/cached";
import { useLikesCover } from "@/features/library/hooks/useLikesCover";
import { useSavedTracks } from "@/features/library/saved/hooks/useSavedTracks";
import cachedSongsCover from "@/assets/cached-songs-cover.svg";
import localFilesCover from "@/assets/local-files-cover.svg";
import { useOfflineModeStore } from "@/features/connectivity";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useTranslation } from "@/languages";
import { Tooltip } from "@/shared/ui";
import DropdownMenu, { type DropdownMenuItem } from "@/shared/ui/DropdownMenu";

interface SidebarLibraryItem {
  key: string;
  title: string;
  href: string;
  cover: ReactNode;
  menu?: DropdownMenuItem[];
  pinned?: boolean;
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
        className="min-h-0 overflow-y-auto px-[6px] pt-[12px] pb-[6px]"
      >
        <div className="flex flex-col items-center gap-[6px]">
          {items.map((item) => (
            <Tooltip
              key={item.key}
              content={item.title}
              side="right"
              sideOffset={12}
              disabled={menu !== null}
            >
              <div className="relative h-[40px] w-[40px] shrink-0">
                <Link
                  to={item.href}
                  aria-label={item.title}
                  aria-current={item.href === current ? "page" : undefined}
                  onContextMenu={(event) => {
                    if (!item.menu?.length) return;
                    event.preventDefault();
                    setMenu({
                      key: item.key,
                      items: item.menu,
                      position: { x: event.clientX, y: event.clientY },
                    });
                  }}
                  style={item.pinned ? PINNED_CUTOUT : undefined}
                  className="group relative h-[40px] w-[40px] shrink-0 overflow-hidden rounded-control bg-border-alpha-14 flex items-center justify-center active:scale-[0.96] transition-transform duration-100"
                >
                  {item.cover}
                </Link>
                {item.pinned ? (
                  <span className="pointer-events-none absolute -right-[4px] -bottom-[4px] flex h-[16px] w-[16px] items-center justify-center rounded-full bg-text-primary text-bg-primary">
                    <PinFill size={10} />
                  </span>
                ) : null}
              </div>
            </Tooltip>
          ))}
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
  const cachedInLibrary = useCachedTracksStore((state) => state.visibleOnline);
  const showCached = useSidebarPrefsStore((state) => state.showCached);
  const showLocal = useSidebarPrefsStore((state) => state.showLocal);
  const pinnedOnly = useSidebarPrefsStore((state) => state.pinnedOnly);
  const menus = useSidebarMenus();
  const { data } = usePlaylistsList();
  const playlists = pinnedFirst(
    data?.playlists ?? [],
    menus.pinnedIds,
    (playlist) => playlist.id,
  ).filter((playlist) => !pinnedOnly || menus.pinnedIds.includes(playlist.id));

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
    ...playlists.map((playlist) => ({
      key: `playlist:${playlist.id}`,
      menu: menus.playlist(playlist.id),
      pinned: menus.pinnedIds.includes(playlist.id),
      title: playlist.title,
      href: `/library/playlist?id=${encodeURIComponent(playlist.id)}`,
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
  ];

  return <SidebarLibraryList items={items} />;
}

function OfflineSidebarLibrary() {
  const { t } = useTranslation();
  const likesCover = useLikesCover();
  const { tracks: savedLikes, isLoading: savedLoading } = useSavedTracks();
  const showCached = useSidebarPrefsStore((state) => state.showCached);
  const showLocal = useSidebarPrefsStore((state) => state.showLocal);
  const menus = useSidebarMenus();

  const items: SidebarLibraryItem[] = [
    ...(savedLikes.length > 0 || savedLoading
      ? [
          {
            key: "likes",
            title: t("library.liked_songs"),
            href: "/library/saved",
            cover: <SvgCover src={likesCover} />,
          },
        ]
      : []),
    ...(showCached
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
  ];

  return <SidebarLibraryList items={items} />;
}

/** Library shortcuts under the nav group, same set and order as the library page. */
export function SidebarLibrary() {
  const offline = useOfflineModeStore((state) => state.offline);
  return offline ? <OfflineSidebarLibrary /> : <OnlineSidebarLibrary />;
}
