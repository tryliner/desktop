import { Link } from "react-router-dom";
import { useCallback, useState } from "react";
import PlayIcon from "@/shared/ui/PlayIcon";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import ExplicitBadge from "@/shared/ui/ExplicitBadge";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { useTranslation } from "@/languages";
import { playerEngine } from "@/features/player";
import { useSongMenuItems } from "@/features/player/hooks/useSongMenuItems";
import {
  fetchCollection,
  prefetchCollection,
} from "@/features/collection/hooks/useCollection";
import {
  collectionPath,
  collectionPreviewState,
} from "@/features/collection/lib/collectionPreview";
import { openRelease } from "@/features/collection/lib/openRelease";

export interface LatestReleaseCardProps {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  releaseType: "album" | "single" | "ep";
  year?: string;
  trackCount?: number;
  explicit?: boolean;
}

// the artist's newest release as a tile in the artist hero, across from the title:
// cover, title and "Single · 2026"; the cover plays the release (play shows on hover),
// the text opens it, the release menu opens on right click like the other cards
export default function LatestReleaseCard({
  id,
  title,
  artist,
  coverUrl,
  releaseType,
  year,
  trackCount,
  explicit = false,
}: LatestReleaseCardProps) {
  const { t } = useTranslation();
  const navigate = useStableNavigate();
  const menuItems = useSongMenuItems({
    id,
    title,
    artists: artist,
    coverUrl,
    searchType: "album",
    totalTracks: trackCount,
  });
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

  const handleMenuOpenChange = useCallback((isOpen: boolean) => {
    setMenuOpen(isOpen);
    if (!isOpen) setMenuPosition(null);
  }, []);

  const path =
    releaseType === "album"
      ? collectionPath("album", id)
      : `/collection?type=release&id=${encodeURIComponent(id)}`;
  const preview = collectionPreviewState({ coverUrl, title });
  const details = [
    t(`collection.${releaseType}`),
    year,
    trackCount && trackCount > 1
      ? `${trackCount} ${t("collection.tracks_count")}`
      : undefined,
  ].filter(Boolean);

  const handlePlay = async () => {
    playerEngine.primeUserGesture();
    const data = await fetchCollection("album", id).catch(() => null);
    const [first] = data?.tracks ?? [];
    if (!data || !first) return;
    playerEngine.clearQueue();
    playerEngine.playTrack(first, data.tracks, `album:${id}`, data.coverUrl);
  };

  return (
    <div
      onContextMenu={handleContextMenu}
      className="flex items-center gap-[12px] rounded-[12px] p-[8px] pr-[14px] bg-bg-panel border border-border-primary/50"
    >
      <button
        type="button"
        onClick={() => void handlePlay()}
        aria-label={t("artist.play")}
        title={t("artist.play")}
        className="group relative size-[64px] shrink-0 cursor-pointer overflow-hidden rounded-[8px] border-0 bg-border-alpha-14 p-0"
      >
        {coverUrl ? (
          <CoverImage
            src={coverUrl}
            alt={title}
            fill
            sizes="64px"
            className="object-cover"
          />
        ) : null}
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          {/* the triangle's visual centre sits left of its box */}
          <PlayIcon size={16} className="translate-x-[1px]" />
        </span>
      </button>
      <Link
        to={path}
        state={preview}
        onPointerDown={() => prefetchCollection("album", id)}
        onClick={(event) => {
          // opens (or plays, for a one-track single) like the release cards do
          event.preventDefault();
          event.currentTarget.blur();
          void openRelease(id, () => navigate(path, preview), {
            releaseType: releaseType === "album" ? undefined : releaseType,
            trackCount,
          });
        }}
        className="flex min-w-0 flex-1 no-underline"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-caption text-text-tertiary">
            {t("artist.latest_release")}
          </span>
          <span className="truncate text-label font-[500] text-text-primary">
            {title}
          </span>
          <span className="flex items-center gap-[5px] truncate text-body text-text-secondary">
            {explicit && <ExplicitBadge />}
            <span className="truncate">{details.join(" · ")}</span>
          </span>
        </div>
      </Link>
      {menuItems.length > 0 && (
        <DropdownMenu
          trigger={<span />}
          items={menuItems}
          open={menuOpen}
          onOpenChange={handleMenuOpenChange}
          position={menuPosition}
        />
      )}
    </div>
  );
}
