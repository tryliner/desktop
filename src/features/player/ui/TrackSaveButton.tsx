import { AddLine, CheckLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import {
  useIsTrackInAnyPlaylist,
  useIsTrackLiked,
  useLikeTrack,
  useModalStore,
} from "@/features/library";
import { useToast } from "@/shared/ui";
import { cn } from "@/shared/lib";

export interface TrackSaveButtonProps {
  id: string;
  title: string;
  artists: string;
  coverUrl: string;
  duration?: string;
  durationMs?: number;
}

/**
 * Spotify-like row save state: a plus on hover when the track is not saved
 * anywhere, or a check when it is liked or in any playlist. Clicking plus adds
 * the track to Liked Songs; clicking the check opens the add-to-playlist modal.
 */
export default function TrackSaveButton({
  id,
  title,
  artists,
  coverUrl,
  duration,
  durationMs,
}: TrackSaveButtonProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const likeTrack = useLikeTrack();
  const liked = useIsTrackLiked(id);
  const { inAnyPlaylist, ready } = useIsTrackInAnyPlaylist(id);
  const saved = liked || inAnyPlaylist;
  const pending = !saved && !ready;

  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending || undefined}
      aria-label={saved ? t("common.add_to_playlist") : t("common.like")}
      title={saved ? t("common.add_to_playlist") : t("common.like")}
      data-prevent-drag
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        if (saved) {
          useModalStore.getState().openAddToPlaylist({
            id,
            title,
            artists,
            coverUrl,
            duration,
            durationMs,
          });
          return;
        }
        if (pending) return;
        likeTrack.mutate(id, {
          onError: () => toast(t("common.error_something_wrong"), "error"),
        });
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.stopPropagation();
        }
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      className={cn(
        "flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 transition-[opacity,color,transform] duration-150 ease-out active:scale-[0.94] focus-visible:opacity-100 disabled:cursor-default",
        saved
          ? "text-accent-brand-text opacity-100"
          : pending
            ? "pointer-events-none opacity-0"
            : "text-text-tertiary opacity-0 group-hover:opacity-100 hover:text-text-primary",
      )}
    >
      {saved ? (
        <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-accent-brand text-btn-primary-text">
          <CheckLine size={13} />
        </span>
      ) : (
        <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border-[1.5px] border-current">
          <AddLine size={13} />
        </span>
      )}
    </button>
  );
}
