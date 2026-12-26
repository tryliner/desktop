import { useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useIsTrackLiked } from "@/shared/library/useIsTrackLiked";
import { useToggleTrackLike } from "@/shared/library/useLikedTracks";
import { ArtistAvatar, ArtistLink } from "@/entities/artist";
import { isLocalTrackId } from "@/shared/media/local";
import { useTranslation } from "@/languages";
import { ScrollableText, TextRoll } from "@/shared/ui";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { useTrackTurn } from "@/shared/playback/useTrackTurn";
import { cn } from "@/shared/lib";
import { HeartFill, HeartLine } from "@mingcute/react";
import { motion } from "framer-motion";

interface FullscreenTrackInfoProps {
  onClose?: () => void;
}

export function FullscreenTrackInfo({ onClose }: FullscreenTrackInfoProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const track = usePlayerStore((s) => s.currentTrack);
  const turn = useTrackTurn();

  const isLocal = isLocalTrackId(track?.id);
  const isLiked = useIsTrackLiked(track?.id);
  const toggleLike = useToggleTrackLike();

  const handleLikeToggle = useCallback(() => {
    if (!track) return;
    toggleLike(track.id);
  }, [track, toggleLike]);

  return (
    <div className="flex w-full items-center gap-[12px]">
      <div className="min-w-0 flex-1">
        <TextRoll
          id={track?.id ?? "none"}
          direction={turn}
          className="flex flex-col gap-[4px]"
        >
          <ScrollableText
            text={track?.title || ""}
            className="font-montserrat m-0 text-[20px] font-[600] leading-[1.2] tracking-[-0.01em] text-white"
          />
          <p className="font-montserrat m-0 flex min-w-0 items-center gap-[6px] text-label font-[500] text-white/70 leading-snug">
            {track?.explicit && (
              <span
                aria-label="Explicit"
                className="inline-flex h-[18px] w-[18px] shrink-0 -translate-y-px items-center justify-center rounded-[5px] bg-white/70 text-black/80"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                  <path
                    d="M2.2 1H7.8V2.4H3.8V4.3H7.2V5.7H3.8V7.6H7.8V9H2.2Z"
                    fill="currentColor"
                  />
                </svg>
              </span>
            )}
            {!isLocal && (
              <ArtistAvatar
                artistId={track?.artistId}
                artistList={track?.artistList}
                size={18}
                className="-translate-y-px"
              />
            )}
            <ArtistLink
              name={track?.artists || ""}
              artistId={track?.artistId}
              artistList={track?.artistList}
              plain={isLocal}
              onNavigate={() => {
                if (location.pathname !== "/player") onClose?.();
              }}
              className="truncate text-white/70"
            />
          </p>
        </TextRoll>
      </div>

      {!isLocal && (
        <button
          type="button"
          aria-label={isLiked ? t("common.unlike") : t("common.like")}
          onClick={handleLikeToggle}
          className={cn(
            "relative inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[11px] border-none bg-white/[0.06] cursor-pointer text-white transition-colors duration-200 ease-out hover:bg-white/[0.12] active:scale-[0.92]",
            "backdrop-blur-xl backdrop-brightness-[1.15]",
          )}
        >
          <motion.span
            initial={false}
            animate={{ scale: isLiked ? [0.6, 1.18, 1] : 1 }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            className="inline-flex"
          >
            {isLiked ? <HeartFill size={20} /> : <HeartLine size={20} />}
          </motion.span>
        </button>
      )}
    </div>
  );
}
