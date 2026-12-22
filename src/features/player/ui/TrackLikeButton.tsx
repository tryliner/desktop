import { HeartFill, HeartLine } from "@mingcute/react";
import { useIsTrackLiked, useToggleTrackLike } from "@/features/library/hooks";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";

export function TrackLikeButton({ trackId }: { trackId: string }) {
  const { t } = useTranslation();
  const liked = useIsTrackLiked(trackId);
  const toggleLike = useToggleTrackLike();

  return (
    <button
      type="button"
      aria-label={liked ? t("common.unlike") : t("common.like")}
      data-tooltip={liked ? t("common.unlike") : t("common.like")}
      aria-pressed={liked}
      onClick={(event) => {
        event.stopPropagation();
        toggleLike(trackId);
      }}
      className={cn(
        "flex cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 transition-colors duration-150 ease-out active:scale-[0.96]",
        liked
          ? "text-accent-brand-text"
          : "text-text-tertiary hover:text-text-primary",
      )}
    >
      {liked ? <HeartFill size={20} /> : <HeartLine size={20} />}
    </button>
  );
}
