import type { Track } from "@/shared/types";
import type { TrackDoubleClickBehavior } from "@/shared/playback/store/playerStoreTypes";
import { playerEngine } from "@/shared/playback/engine/playerEngine";

type ToastFn = (
  message: string,
  variant?: "checkmark",
  options?: { description?: string },
) => void;

export function runTrackDoubleClick(
  behavior: TrackDoubleClickBehavior,
  track: Track,
  onPlay: (() => void) | undefined,
  toast: ToastFn,
  t: (key: string) => string,
): void {
  if (playerEngine.getSnapshot().transportLocked) return;
  const description = track.artists
    ? `${track.title} — ${track.artists}`
    : track.title;

  if (behavior === "next") {
    playerEngine.playNext(track);
    toast(t("common.play_next"), "checkmark", { description });
    return;
  }

  if (behavior === "queue") {
    playerEngine.addToQueue(track);
    toast(t("common.added_to_queue"), "checkmark", { description });
    return;
  }

  onPlay?.();
}
