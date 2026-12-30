import { isRadioContext } from "../engine/radioMode";
import type { PlayerState } from "../store/playerStore";

export type QueueTimingState = Pick<
  PlayerState,
  | "queue"
  | "currentIndex"
  | "positionMs"
  | "durationMs"
  | "repeat"
  | "playbackContext"
  | "playbackRate"
  | "keepSpeedAcrossTracks"
  | "globalSpeedPitch"
  | "trackAudioOverrides"
>;

export function queueTimeLeftMs(state: QueueTimingState): number | null {
  const { queue, currentIndex, trackAudioOverrides } = state;
  const current = queue[currentIndex];
  if (!current || state.repeat !== "off") return null;
  if (isRadioContext(state.playbackContext)) return null;

  const currentMs = state.durationMs || current.durationMs;
  if (!currentMs) return null;

  const upcomingRate = state.keepSpeedAcrossTracks
    ? state.globalSpeedPitch.playbackRate
    : 1;
  let total = Math.max(0, currentMs - state.positionMs) / state.playbackRate;
  for (let index = currentIndex + 1; index < queue.length; index++) {
    const track = queue[index];
    if (!track?.durationMs) return null;
    const rate =
      trackAudioOverrides[track.id]?.speedPitch?.playbackRate ?? upcomingRate;
    total += track.durationMs / rate;
  }
  return total;
}
