import { memo, useEffect, useRef, useState } from "react";
import {
  AlertFill,
  FolderOpenLine,
  More2Fill,
  RepeatFill,
} from "@mingcute/react";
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
  isLocal?: boolean;
  localMissing?: boolean;
  onLocateFile?: () => void;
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
  isLocal = false,
  localMissing = false,
  onLocateFile,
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
        className ?? ""
      } ${onPlay ? "cursor-pointer" : ""} ${onPlay && !className?.includes("hover:bg-") ? "hover:bg-border-alpha-14" : ""}`}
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
        if (!onPlay) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onPlay();
        }
      }}
      role={onPlay ? "button" : undefined}
      tabIndex={onPlay ? 0 : undefined}
    >
      <div className={`flex items-center ${gapClass} min-w-0`}>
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
                } ${localMissing ? "opacity-45 grayscale" : ""}`}
                draggable={false}
              />
            )}
            {localMissing && (
              <span
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 text-amber-400"
                aria-hidden
              >
                <AlertFill size={18} />
              </span>
            )}
          </div>
        )}

        <div className="min-w-0 flex flex-col gap-[2px]">
          <div className="flex items-center gap-[8px]">
            {hideArtists && explicit && (
              <ExplicitBadge size="md" className="-mr-[2px] shrink-0" />
            )}
            <h3
              className={`m-0 max-w-[min(52vw,560px)] overflow-hidden text-ellipsis whitespace-nowrap ${titleSizeClass} leading-[1.2] ${
                localMissing ? "text-text-secondary" : "text-text-primary"
              }`}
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
            {localMissing ? (
              <span className="inline-flex shrink-0 items-center gap-[4px] rounded-full bg-amber-500/15 px-[8px] py-[2px] text-[11px] font-[500] text-amber-400">
                <AlertFill size={11} />
                {t("playlist.local.missing_badge")}
              </span>
            ) : isLocal ? (
              <span className="inline-flex shrink-0 items-center rounded-full bg-fill px-[7px] py-[1.5px] text-[10.5px] font-[500] text-text-tertiary">
                {t("playlist.local.local_badge")}
              </span>
            ) : null}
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

      <div className="flex items-center shrink-0 ml-[16px] gap-[12px]">
        {localMissing && onLocateFile && (
          <button
            type="button"
            data-prevent-drag
            onClick={(e) => {
              e.stopPropagation();
              onLocateFile();
            }}
            className="inline-flex h-[28px] cursor-pointer items-center gap-[5px] rounded-full border border-amber-500/30 bg-amber-500/15 px-[10px] text-caption font-[500] text-amber-300 transition-colors hover:bg-amber-500/25 active:scale-[0.97]"
          >
            <FolderOpenLine size={13} />
            <span>{t("playlist.local.locate_button")}</span>
          </button>
        )}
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
