import { useCallback, useMemo, type MouseEvent } from "react";
import { useTranslation } from "@/languages";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { ExplicitBadge } from "@/shared/ui";
import { prefetchCollection } from "../hooks/useCollection";
import { useReleaseActions } from "../hooks/useReleaseActions";
import {
  collectionPath,
  collectionPreviewState,
} from "../lib/collectionPreview";
import { openRelease } from "../lib/openRelease";
import ReleaseCardFrame from "./ReleaseCardFrame";

export interface ReleaseCardProps {
  id: string;
  title: string;
  artists?: string;
  coverUrl: string;
  releaseType: "single" | "ep";
  year?: string;
  explicit?: boolean;
  className?: string;
}

export default function ReleaseCard({
  id,
  title,
  artists,
  coverUrl,
  releaseType,
  year,
  explicit = false,
  className = "",
}: ReleaseCardProps) {
  const { t } = useTranslation();
  const navigate = useStableNavigate();
  const label =
    releaseType === "ep" ? t("collection.ep") : t("collection.single");
  const path =
    releaseType === "single"
      ? `/collection?type=release&id=${encodeURIComponent(id)}`
      : collectionPath("album", id);

  const previewState = useMemo(
    () =>
      collectionPreviewState({
        coverUrl,
        title,
        subtitle: artists || year || label,
      }),
    [artists, coverUrl, label, title, year],
  );

  const { busyAction, playRelease, menuItems } = useReleaseActions({
    id,
    title,
    coverUrl,
    artists,
    releaseType,
    year,
  });

  const handlePrefetch = useCallback(
    () => prefetchCollection("album", id),
    [id],
  );

  const handleOpen = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (releaseType !== "single") return;
      event.preventDefault();
      event.currentTarget.blur();
      void openRelease(id, () => navigate(path, previewState), { releaseType });
    },
    [id, navigate, path, previewState, releaseType],
  );

  return (
    <ReleaseCardFrame
      title={title}
      coverUrl={coverUrl}
      to={path}
      linkState={previewState}
      className={className}
      busy={busyAction !== null}
      playing={busyAction === "play"}
      menuItems={menuItems}
      onPrefetch={handlePrefetch}
      onOpen={handleOpen}
      onPlay={playRelease}
      meta={
        <>
          {explicit && <ExplicitBadge />}
          <span>{label}</span>
          {year && (
            <>
              <span
                className="w-[3px] h-[3px] rounded-full bg-text-tertiary/40 shrink-0"
                aria-hidden
              />
              <span>{year}</span>
            </>
          )}
        </>
      }
    />
  );
}
