import {
  memo,
  useCallback,
  useMemo,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useTranslation } from "@/languages";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { ExplicitBadge, type DropdownMenuItem } from "@/shared/ui";
import { prefetchCollection } from "../hooks/useCollection";
import { useReleaseActions } from "../hooks/useReleaseActions";
import {
  collectionPath,
  collectionPreviewState,
} from "../lib/collectionPreview";
import { isSingleRelease, openRelease } from "../lib/openRelease";
import ReleaseCardFrame from "./ReleaseCardFrame";

export interface AlbumCardProps {
  id: string;
  title: string;
  coverUrl: string;
  artists?: string;
  year?: string;
  explicit?: boolean;
  trackCount?: number;
  subtitle?: string;
  badge?: ReactNode;
  className?: string;
  menuItems?: DropdownMenuItem[];
}

function AlbumCard({
  id,
  title,
  coverUrl,
  artists,
  year,
  explicit = false,
  trackCount,
  subtitle,
  badge,
  className = "",
  menuItems,
}: AlbumCardProps) {
  const { t } = useTranslation();
  const navigate = useStableNavigate();

  const releaseActions = useReleaseActions({
    id,
    title,
    coverUrl,
    artists,
    subtitle,
    year,
    totalTracks: trackCount,
  });

  const resolvedMenuItems =
    menuItems && menuItems.length > 0 ? menuItems : releaseActions.menuItems;

  const path = collectionPath("album", id);
  const previewState = useMemo(
    () =>
      collectionPreviewState({
        coverUrl,
        title,
        subtitle: subtitle || artists || year,
      }),
    [artists, coverUrl, subtitle, title, year],
  );

  const handlePrefetch = useCallback(
    () => prefetchCollection("album", id),
    [id],
  );

  const handleOpen = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (isSingleRelease({ trackCount }) === false) return;
      event.preventDefault();
      event.currentTarget.blur();
      void openRelease(id, () => navigate(path, previewState), { trackCount });
    },
    [id, navigate, path, previewState, trackCount],
  );

  return (
    <ReleaseCardFrame
      title={title}
      coverUrl={coverUrl}
      to={path}
      linkState={previewState}
      className={className}
      busy={releaseActions.busyAction !== null}
      playing={releaseActions.busyAction === "play"}
      menuItems={resolvedMenuItems}
      onPrefetch={handlePrefetch}
      onOpen={handleOpen}
      onPlay={releaseActions.playRelease}
      meta={
        <>
          {badge}
          {explicit && <ExplicitBadge />}
          {subtitle ? (
            <span className="truncate">{subtitle}</span>
          ) : (
            <>
              {year && <span>{year}</span>}
              {year && trackCount != null && trackCount > 0 && (
                <span
                  className="w-[3px] h-[3px] rounded-full bg-text-tertiary/40 shrink-0"
                  aria-hidden
                />
              )}
              {trackCount != null && trackCount > 0 && (
                <span>{t("common.tracks", { count: trackCount })}</span>
              )}
            </>
          )}
        </>
      }
    />
  );
}

export default memo(AlbumCard);
