import { playerEngine, toVolumeGain, usePlayerStore } from "@/features/player";
import type { MprisAction, MprisRepeatMode } from "@/features/mpris";

function isRepeatMode(value: unknown): value is MprisRepeatMode {
  return value === "off" || value === "all" || value === "one";
}

export function dispatchMprisAction(action: MprisAction): void {
  if (!action || typeof action !== "object") return;

  switch (action.type) {
    case "play":
      playerEngine.resume();
      break;
    case "pause":
      playerEngine.pause();
      break;
    case "playPause":
      playerEngine.togglePlayPause();
      break;
    case "stop":
      playerEngine.stop();
      break;
    case "next":
      void playerEngine.skipNextPreservingState();
      break;
    case "previous":
      void playerEngine.skipPreviousPreservingState();
      break;
    case "seek":
      if (
        typeof action.positionMs === "number" &&
        Number.isFinite(action.positionMs) &&
        action.trackId === usePlayerStore.getState().currentTrack?.id
      ) {
        playerEngine.seekFromMpris(Math.max(0, action.positionMs));
      }
      break;
    case "setVolume":
      if (typeof action.volume === "number" && Number.isFinite(action.volume)) {
        playerEngine.setVolume(toVolumeGain(action.volume));
      }
      break;
    case "setShuffle":
      if (typeof action.shuffle === "boolean") {
        playerEngine.setShuffle(action.shuffle);
      }
      break;
    case "setRepeat":
      if (isRepeatMode(action.repeat)) {
        playerEngine.setRepeat(action.repeat);
      }
      break;
  }
}
