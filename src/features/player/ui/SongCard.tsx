import { memo, useEffect, useRef, useState } from "react";
import { CheckLine, More2Fill, RepeatFill } from "@mingcute/react";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import { useTranslation } from "@/languages";
import { ArtistLink } from "@/features/artist";
import HighlightedText from "@/shared/ui/HighlightedText";
import ExplicitBadge from "@/shared/ui/ExplicitBadge";
import SourceBadge from "@/shared/ui/SourceBadge";
import CoverImage from "@/features/covers/ui/CoverImage";
import { isCoverReady } from "@/features/covers/lib/coverArt";
import type { TrackArtist } from "@/shared/types";

export interface SongCardProps {
  id?: string;
  title: string;
  artists?: string;
  artistId?: string;
  artistList?: TrackArtist[];
  artistsClickable?: boolean;
  coverUrl: string;
  className?: string;
  onPlay?: () => void;
  onDoubleClick?: () => void;
  duration?: string;
  releaseDate?: string;
  /** replaces the artists of the second line (artist pages: featured artists and plays) */
  subtitle?: React.ReactNode;
  explicit?: boolean;
  imageShape?: "square" | "circle";
  trackNumber?: number;
  repostedBy?: string;
  menuItems?: DropdownMenuItem[];
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
  menuPosition?: { x: number; y: number } | null;
  onContextMenu?: (e: React.MouseEvent) => void;
  onNavigate?: () => void;
  compact?: boolean;
  icon?: React.ReactNode;
  showReorderHandle?: boolean;
  onGrabStart?: (e: React.PointerEvent<HTMLDivElement>) => void;
  /** search query whose matches get marked in the title */
  highlight?: string;
  hideArtists?: boolean;
  trailingAction?: React.ReactNode;
  showSource?: boolean;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (e: React.MouseEvent) => void;
}

function SongCard({
  id,
  title,
  artists,
  artistId,
  artistList,
  artistsClickable = true,
  coverUrl,
  className,
  onPlay,
  onDoubleClick,
  duration,
  releaseDate,
  subtitle,
  explicit = false,
  imageShape = "square",
  trackNumber,
  repostedBy,
  menuItems,
  menuOpen,
  onMenuOpenChange,
  menuPosition,
  onContextMenu,
  onNavigate,
  compact = false,
  icon,
  onGrabStart,
  highlight,
  hideArtists = false,
  trailingAction,
  showSource = false,
  selectionMode = false,
  selected = false,
  onToggleSelect,
}: SongCardProps) {
  const { t } = useTranslation();
  const [imageLoaded, setImageLoaded] = useState(() => isCoverReady(coverUrl));
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setImageLoaded(isCoverReady(coverUrl));
  }, [coverUrl]);

  const imageSizeClass = compact
    ? "h-[40px] w-[40px]"
    : hideArtists
      ? "h-[36px] w-[48px]"
      : "h-[48px] w-[48px]";
  const titleSizeClass = compact ? "text-label" : "text-[16px]";
  const artistSizeClass = compact ? "text-caption" : "text-title";
  const gapClass = compact ? "gap-[12px]" : "gap-[16px]";
  const paddingClass = compact
    ? "p-[6px]"
    : hideArtists
      ? "px-[8px] py-[4px]"
      : "p-[8px]";

  const handleClick = (e: React.MouseEvent) => {
    if (typeof window !== "undefined" && window.__linerWasDragging) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (
      onToggleSelect &&
      (selectionMode || e.ctrlKey || e.metaKey || e.shiftKey)
    ) {
      e.preventDefault();
      e.stopPropagation();
      onToggleSelect(e);
      return;
    }
    if (!onPlay) return;
    if (!onDoubleClick) {
      onPlay();
      return;
    }

    const detail = (e as React.MouseEvent<HTMLDivElement>).detail;
    if (detail >= 2) {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      onDoubleClick();
      return;
    }

    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null;
      if (typeof window !== "undefined" && window.__linerWasDragging) return;
      onPlay();
    }, 200);
  };

  return (
    <div
      className={`group w-full flex items-center justify-between rounded-control ${paddingClass} outline-none transition-colors duration-150 ease-out ${
        selected ? "bg-fill-hover ring-1 ring-inset ring-border-alpha-14" : ""
      } ${className ?? ""} ${onPlay || onToggleSelect ? "cursor-pointer" : ""} ${
        (onPlay || onToggleSelect) &&
        !selected &&
        !className?.includes("hover:bg-")
          ? "hover:bg-border-alpha-14"
          : ""
      }`}
      onClick={handleClick}
      onPointerDown={(e) => {
        if (clickTimerRef.current) {
          clearTimeout(clickTimerRef.current);
          clickTimerRef.current = null;
        }
        if (e.clientY <= 32) return;
        if (!onGrabStart) return;
        const target = e.target as HTMLElement;
        if (
          target.closest("button") ||
          target.closest("a") ||
          target.closest("[role='menuitem']") ||
          target.closest("[data-prevent-drag]")
        ) {
          return;
        }
        onGrabStart(e);
      }}
      onContextMenu={onContextMenu}
      onKeyDown={(event) => {
        if (selectionMode && onToggleSelect) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onToggleSelect(event as unknown as React.MouseEvent);
          }
          return;
        }
        if (!onPlay) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onPlay();
        }
      }}
      role={onPlay || onToggleSelect ? "button" : undefined}
      tabIndex={onPlay || onToggleSelect ? 0 : undefined}
      aria-selected={selectionMode ? selected : undefined}
    >
      <div className={`flex items-center ${gapClass} min-w-0`}>
        {(selectionMode || selected) && onToggleSelect && (
          <button
            type="button"
            data-prevent-drag
            aria-label={
              selected
                ? t("playlist.selection.deselect")
                : t("playlist.selection.select")
            }
            aria-pressed={selected}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(e);
            }}
            className={`flex h-[20px] w-[20px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border transition-colors ${
              selected
                ? "border-text-primary bg-text-primary text-bg-canvas"
                : "border-border-alpha-33 bg-transparent text-transparent hover:border-text-secondary"
            }`}
          >
            <CheckLine size={14} />
          </button>
        )}
        {trackNumber !== undefined ? (
          <div
            className={`flex ${imageSizeClass} shrink-0 items-center justify-center ${titleSizeClass} text-text-tertiary`}
            style={{
              fontWeight: 400,
            }}
          >
            {trackNumber}
          </div>
        ) : (
          <div
            className={`relative ${imageSizeClass} shrink-0 overflow-hidden bg-bg-panel flex items-center justify-center ${
              imageShape === "circle" ? "rounded-full" : "rounded-control"
            }`}
          >
            {icon ? (
              icon
            ) : (
              <CoverImage
                key={coverUrl}
                src={coverUrl}
                alt={title}
                fill
                sizes={compact ? "40px" : "48px"}
                placeholder="empty"
                onLoadStart={() => setImageLoaded(isCoverReady(coverUrl))}
                onLoad={() => setImageLoaded(true)}
                className={`object-cover pointer-events-none transition-opacity duration-300 ${
                  imageLoaded ? "opacity-100" : "opacity-0"
                }`}
                draggable={false}
              />
            )}
          </div>
        )}

        <div className="min-w-0 flex flex-col gap-[2px]">
          <div className="flex items-center gap-[8px]">
            {hideArtists && explicit && (
              <ExplicitBadge size="md" className="-mr-[2px] shrink-0" />
            )}
            <h3
              className={`m-0 max-w-[min(52vw,560px)] overflow-hidden text-ellipsis whitespace-nowrap ${titleSizeClass} leading-[1.2] text-text-primary`}
              style={{
                fontWeight: hideArtists ? 500 : 400,
              }}
            >
              {highlight ? (
                <HighlightedText text={title} query={highlight} />
              ) : (
                title
              )}
            </h3>
            {showSource && <SourceBadge trackId={id} />}
            {repostedBy && (
              <div
                className="flex items-center gap-[4px] text-text-tertiary text-body"
                title={t("common.reposted_by", { name: repostedBy })}
              >
                <RepeatFill size={14} />
                <span>{repostedBy}</span>
              </div>
            )}
          </div>
          {!hideArtists && (
            <p
              className={`m-0 flex min-w-0 items-center ${artistSizeClass} leading-[1.2] text-text-secondary overflow-hidden`}
              style={{
                fontWeight: 350,
              }}
            >
              {explicit && (
                <ExplicitBadge size="md" className="mr-[6px] shrink-0" />
              )}
              {subtitle ? (
                <span className="flex min-w-0 items-center truncate">
                  {subtitle}
                </span>
              ) : artistsClickable ? (
                <ArtistLink
                  name={artists}
                  artistId={artistId}
                  artistList={artistList}
                  onNavigate={onNavigate}
                  className="text-text-secondary"
                />
              ) : (
                <span className="truncate select-none">{artists}</span>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center shrink-0 ml-[16px] gap-[16px]">
        {releaseDate && (
          <span
            className="text-label text-text-tertiary"
            style={{
              fontWeight: 400,
            }}
          >
            {releaseDate}
          </span>
        )}
        {duration && (
          <span
            className="text-label text-text-tertiary"
            style={{
              fontWeight: 400,
            }}
          >
            {duration}
          </span>
        )}
        {menuItems && menuItems.length > 0 && (
          <DropdownMenu
            trigger={
              <button
                type="button"
                aria-label={t("common.more_options")}
                className="flex cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-text-tertiary transition-colors duration-150 ease-out hover:text-text-primary active:scale-[0.96]"
              >
                <More2Fill size={20} />
              </button>
            }
            items={menuItems}
            open={menuOpen}
            onOpenChange={onMenuOpenChange}
            position={menuPosition}
          />
        )}
        {trailingAction}
      </div>
    </div>
  );
}

export default memo(SongCard);
