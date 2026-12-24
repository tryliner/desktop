import {
  SkipNext,
  SkipPrevious,
  Repeat,
  RepeatOne,
  Shuffle,
} from "@solar-icons/react";
import { PLAY_FACE_ICON, PlayerMorphIcon } from "@/shared/ui/morphPlayerIcons";
import {
  playFace,
  playFaceLabel,
  type PlayFace,
} from "@/shared/playback/playFace";
import { usePlayerState } from "@/shared/playback/usePlayerState";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import {
  isRadioContext,
  nextRepeatMode,
} from "@/shared/playback/engine/radioMode";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";

const iconButtonClass =
  "inline-flex h-[36px] w-[36px] items-center justify-center text-white opacity-80 transition-all duration-150 ease-out hover:opacity-100 active:scale-[0.94] shrink-0 border-none bg-transparent cursor-pointer disabled:pointer-events-none disabled:!opacity-30";

interface PlayPauseIconProps {
  face: PlayFace;
  loading: boolean;
}

function PlayPauseIcon({ face, loading }: PlayPauseIconProps) {
  return (
    <span className="relative flex h-[30px] w-[30px] items-center justify-center">
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center transition-transform",
          loading && "opacity-0",
          face === "play" && "translate-x-[2px]",
        )}
      >
        <PlayerMorphIcon icon={PLAY_FACE_ICON[face]} size={30} />
      </span>
      {loading && (
        <span
          className="absolute h-[24px] w-[24px] animate-spin rounded-full border-[2px] border-current border-t-transparent"
          aria-label="Loading playback"
        />
      )}
    </span>
  );
}

export function FullscreenTransportControls() {
  const player = usePlayerState();
  const { t } = useTranslation();
  const face = playFace(player.status, player.room);

  return (
    <div className="flex w-full min-w-0 items-center justify-center gap-[18px]">
      <button
        type="button"
        aria-label={
          player.shuffle ? t("player.shuffle_on") : t("player.shuffle_off")
        }
        disabled={player.transportLocked}
        onClick={() => playerEngine.setShuffle(!player.shuffle)}
        className={cn(
          iconButtonClass,
          player.shuffle ? "!opacity-100" : "!opacity-60",
        )}
      >
        <Shuffle size={24} weight="Outline" />
      </button>

      <button
        type="button"
        aria-label="Previous track"
        disabled={player.transportLocked}
        onClick={() => void playerEngine.skipPrevious()}
        className={iconButtonClass}
      >
        <SkipPrevious size={22} weight="Bold" />
      </button>

      <button
        type="button"
        aria-label={playFaceLabel(face, t)}
        title={player.room ? playFaceLabel(face, t) : undefined}
        onClick={() => void playerEngine.togglePlayPause()}
        className={cn(iconButtonClass, "h-[44px] w-[44px] opacity-95")}
      >
        <PlayPauseIcon face={face} loading={player.status === "loading"} />
      </button>

      <button
        type="button"
        aria-label="Next track"
        disabled={player.transportLocked}
        onClick={() => void playerEngine.skipNext()}
        className={iconButtonClass}
      >
        <SkipNext size={22} weight="Bold" />
      </button>

      <button
        type="button"
        aria-label="Repeat"
        disabled={player.transportLocked || !!player.room}
        onClick={() =>
          playerEngine.setRepeat(
            nextRepeatMode(
              player.repeat,
              isRadioContext(player.playbackContext),
            ),
          )
        }
        className={cn(
          iconButtonClass,
          player.repeat !== "off" ? "!opacity-100" : "!opacity-60",
        )}
      >
        {player.repeat === "one" ? (
          <RepeatOne size={24} />
        ) : (
          <Repeat size={24} />
        )}
      </button>
    </div>
  );
}
