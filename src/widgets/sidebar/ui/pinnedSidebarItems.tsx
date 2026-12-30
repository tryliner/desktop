import {
  AlbumFill,
  ArrowDownLine,
  ArrowUpLine,
  Music2Fill,
  PinLine,
  User3Fill,
} from "@mingcute/react";
import CoverImage from "@/features/covers/ui/CoverImage";
import type { PinnedSidebarItem } from "@/features/library";
import { playerEngine } from "@/features/player";
import type { Track } from "@/shared/types";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";

export function PinnedItemCover({ item }: { item: PinnedSidebarItem }) {
  if (item.coverUrl) {
    return (
      <CoverImage
        src={item.coverUrl}
        alt={item.title}
        fill
        sizes="40px"
        className="object-cover transition-all duration-300 group-hover:brightness-[1.15]"
        draggable={false}
        unoptimized
      />
    );
  }
  if (item.kind === "artist") {
    return <User3Fill size={20} className="text-border-alpha-33" />;
  }
  if (item.kind === "album") {
    return <AlbumFill size={20} className="text-border-alpha-33" />;
  }
  return <Music2Fill size={20} className="text-border-alpha-33" />;
}

export function pinnedItemHref(item: PinnedSidebarItem): string | undefined {
  if (item.kind === "album") {
    return `/collection?type=album&id=${encodeURIComponent(item.id)}`;
  }
  if (item.kind === "artist") {
    return `/artist?id=${encodeURIComponent(item.id)}`;
  }
  return undefined;
}

export function pinnedItemTooltip(item: PinnedSidebarItem): string {
  if (item.subtitle && (item.kind === "track" || item.kind === "album")) {
    return `${item.title} — ${item.subtitle}`;
  }
  return item.title;
}

export function playPinnedTrack(item: PinnedSidebarItem): void {
  const track: Track = {
    id: item.id,
    title: item.title,
    artists: item.subtitle ?? "",
    artistId: item.artistId,
    coverUrl: item.coverUrl ?? "",
    durationMs: item.durationMs ?? 0,
    playCount: 0,
  };
  void playerEngine.playTrack(track, [track], null, item.coverUrl ?? null);
}

interface PinnedMenuHandlers {
  t: (key: string) => string;
  unpinItem: (key: string) => void;
  movePinnedItem: (key: string, direction: "up" | "down") => void;
}

export function buildPinnedItemMenu(
  item: PinnedSidebarItem,
  index: number,
  total: number,
  { t, unpinItem, movePinnedItem }: PinnedMenuHandlers,
): DropdownMenuItem[] {
  return [
    {
      id: "unpin",
      label: t("library.sidebar.unpin"),
      icon: <PinLine size={15} />,
      onClick: () => unpinItem(item.key),
    },
    {
      id: "move-up",
      label: t("library.sidebar.move_up"),
      icon: <ArrowUpLine size={15} />,
      disabled: index === 0,
      onClick: () => movePinnedItem(item.key, "up"),
    },
    {
      id: "move-down",
      label: t("library.sidebar.move_down"),
      icon: <ArrowDownLine size={15} />,
      disabled: index === total - 1,
      onClick: () => movePinnedItem(item.key, "down"),
    },
  ];
}
