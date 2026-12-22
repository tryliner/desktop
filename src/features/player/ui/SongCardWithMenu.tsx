import { memo, useCallback, useMemo, useState } from "react";
import { CheckCircleLine } from "@mingcute/react";
import SongCard from "./SongCard";
import { useSongMenuItems } from "../hooks/useSongMenuItems";
import { runTrackDoubleClick } from "../engine/doubleClickTrack";
import { usePlayerStore } from "../store/playerStore";
import { useToast } from "@/shared/ui";
import { useTranslation } from "@/languages";

import type { Track, TrackArtist } from "@/shared/types";
import { isLocalTrackId } from "@/shared/media/local";
import { cn } from "@/shared/lib";

export interface SongCardWithMenuProps {
  id?: string;
  title: string;
  artists: string;
  artistId?: string;
  artistList?: TrackArtist[];
  coverUrl: string;
  className?: string;
  onPlay?: () => void;
  duration?: string;
  durationMs?: number;
  releaseDate?: string;
  /** replaces the artists of the second line (artist pages) */
  subtitle?: React.ReactNode;
  explicit?: boolean;
  hideArtists?: boolean;
  imageShape?: "square" | "circle";
  trackNumber?: number;
  repostedBy?: string;
  searchType?: "track" | "album" | "artist" | "playlist";
  totalTracks?: number;
  playlistId?: string;
  playlistItemId?: string;
  playlistTitle?: string;
  track?: Track;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (e: React.MouseEvent) => void;
  onNavigate?: () => void;
  compact?: boolean;
  icon?: React.ReactNode;
  showReorderHandle?: boolean;
  onGrabStart?: (e: React.PointerEvent<HTMLDivElement>) => void;
  highlight?: string;
  trailingAction?: React.ReactNode;
  /** play queue rows: adds "Remove from queue" to the card menu */
  onRemoveFromQueue?: () => void;
  onRemoveFromDevice?: () => void;
  /**
   * listed but not playable yet (a track of an upcoming album): greyed out, as youtube music
   * shows it, with "Not out yet" in the row where the length goes, and nothing on it reacts
   * (no play, no menu)
   */
  unavailable?: boolean;
  /** why it is `unavailable`: "Premium only" for "premium", else "Not out yet" */
  unavailableReason?: "premium";
  showSource?: boolean;
}

function SongCardWithMenu({
  id,
  title,
  artists,
  artistId,
  artistList,
  coverUrl,
  className,
  onPlay,
  duration,
  durationMs,
  releaseDate,
  subtitle,
  explicit,
  hideArtists,
  imageShape,
  trackNumber,
  repostedBy,
  searchType,
  totalTracks,
  playlistId,
  playlistItemId,
  playlistTitle,
  track,
  selectionMode,
  selected,
  onToggleSelect,
  onNavigate,
  compact,
  icon,
  showReorderHandle,
  onGrabStart,
  highlight,
  trailingAction,
  onRemoveFromQueue,
  onRemoveFromDevice,
  unavailable,
  unavailableReason,
  showSource,
}: SongCardWithMenuProps) {
  const resolvedDurationMs = useMemo(() => {
    if (durationMs !== undefined) return durationMs;
    if (!duration) return 0;
    const parts = duration.split(":").map(Number);
    if (parts.length === 2) {
      return (parts[0] * 60 + parts[1]) * 1000;
    }
    if (parts.length === 3) {
      return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
    }
    return 0;
  }, [duration, durationMs]);

  const baseMenuItems = useSongMenuItems({
    id,
    title,
    artists,
    artistId,
    artistList,
    coverUrl,
    duration,
    durationMs: resolvedDurationMs,
    searchType,
    totalTracks,
    playlistId,
    playlistItemId,
    playlistTitle,
    onRemoveFromQueue,
    onRemoveFromDevice,
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const { t } = useTranslation();
  const { toast } = useToast();

  const menuItems = useMemo(() => {
    const isTrackItem = searchType === "track" || !searchType;
    if (!onToggleSelect || !isTrackItem) return baseMenuItems;
    return [
      {
        id: "toggle-select",
        label: selected
          ? t("playlist.selection.deselect")
          : t("playlist.selection.select"),
        icon: <CheckCircleLine size={15} />,
        onClick: () => onToggleSelect({} as React.MouseEvent),
      },
      ...baseMenuItems,
    ];
  }, [baseMenuItems, onToggleSelect, searchType, selected, t]);
  const trackDoubleClickBehavior = usePlayerStore(
    (state) => state.trackDoubleClickBehavior,
  );

  const handleDoubleClick = useCallback(() => {
    if (!id) return;
    runTrackDoubleClick(
      trackDoubleClickBehavior,
      track ?? {
        id,
        title,
        artists,
        artistId,
        artistList,
        coverUrl,
        durationMs: resolvedDurationMs,
        playCount: 0,
      },
      onPlay,
      toast,
      t,
    );
  }, [
    trackDoubleClickBehavior,
    id,
    track,
    title,
    artists,
    artistId,
    artistList,
    coverUrl,
    resolvedDurationMs,
    onPlay,
    toast,
    t,
  ]);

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

  if (unavailable) {
    return (
      // no tooltip: the app's tooltip floated off the row, so the note sits in the row itself
      <div aria-disabled className="cursor-default select-none">
        <SongCard
          id={id}
          title={title}
          highlight={highlight}
          artists={artists}
          artistId={artistId}
          artistList={artistList}
          artistsClickable={false}
          coverUrl={coverUrl}
          className={cn(className, "pointer-events-none opacity-40")}
          duration={
            unavailableReason === "premium"
              ? t("player.premium_only")
              : t("player.not_out_yet")
          }
          releaseDate={releaseDate}
          subtitle={subtitle}
          explicit={explicit}
          hideArtists={hideArtists}
          imageShape={imageShape}
          trackNumber={trackNumber}
          compact={compact}
          icon={icon}
          menuItems={[]}
        />
      </div>
    );
  }

  return (
    <SongCard
      id={id}
      title={title}
      highlight={highlight}
      artists={artists}
      artistId={artistId}
      artistList={artistList}
      artistsClickable={!isLocalTrackId(id)}
      coverUrl={coverUrl}
      className={className}
      onPlay={onPlay}
      onDoubleClick={handleDoubleClick}
      duration={duration}
      releaseDate={releaseDate}
      subtitle={subtitle}
      explicit={explicit}
      hideArtists={hideArtists}
      imageShape={imageShape}
      trackNumber={trackNumber}
      repostedBy={repostedBy}
      menuItems={menuItems}
      menuOpen={menuOpen}
      onMenuOpenChange={handleMenuOpenChange}
      onContextMenu={handleContextMenu}
      menuPosition={menuPosition}
      onNavigate={onNavigate}
      compact={compact}
      icon={icon}
      showReorderHandle={showReorderHandle}
      onGrabStart={onGrabStart}
      trailingAction={trailingAction}
      showSource={showSource}
      selectionMode={selectionMode}
      selected={selected}
      onToggleSelect={onToggleSelect}
    />
  );
}

export default memo(SongCardWithMenu);
