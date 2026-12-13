import { playerEngine } from "@/features/player/engine/playerEngine";
import { usePlayerStore } from "@/features/player/store/playerStore";
import {
  stepVolumeGain,
  toVolumeGain,
  toVolumeLevel,
} from "@/features/player/engine/volume";
import { useShortcutsStore } from "@/features/shortcuts/store/shortcutsStore";
import { showToast } from "@/shared/ui/Toast";
import type { Track } from "@/shared/types";
import type { OverlayAction } from "../contracts";

const DEFAULT_UNMUTE_LEVEL = 0.7;

interface OverlayActionContext {
  currentTrack: Track | null;
  toggleLike: (
    trackId: string,
    options: { onSuccess: (liked: boolean) => void },
  ) => void;
  lastUnmutedLevelRef: { current: number };
}

export function applyOverlayAction(
  action: OverlayAction,
  { currentTrack, toggleLike, lastUnmutedLevelRef }: OverlayActionContext,
) {
  switch (action.type) {
    case "togglePlay":
      void playerEngine.togglePlayPause();
      break;
    case "play":
      void playerEngine.resume();
      break;
    case "pause":
      playerEngine.pause();
      break;
    case "next":
      void playerEngine.skipNext();
      break;
    case "prev":
      void playerEngine.skipPrevious();
      break;
    case "seek":
      if (typeof action.payload?.positionMs === "number") {
        playerEngine.seek(action.payload.positionMs);
      }
      break;
    case "seekBy": {
      const deltaMs = action.payload?.deltaMs;
      if (typeof deltaMs !== "number") break;
      const { positionMs, durationMs: total } = usePlayerStore.getState();
      const upperBound = total > 0 ? total : positionMs + Math.abs(deltaMs);
      playerEngine.seek(
        Math.min(upperBound, Math.max(0, positionMs + deltaMs)),
      );
      break;
    }
    case "toggleMute": {
      const level = toVolumeLevel(usePlayerStore.getState().volume);
      if (level > 0) {
        lastUnmutedLevelRef.current = level;
        playerEngine.setVolume(0);
      } else {
        playerEngine.setVolume(
          toVolumeGain(lastUnmutedLevelRef.current || DEFAULT_UNMUTE_LEVEL),
        );
      }
      break;
    }
    case "like":
      if (currentTrack) {
        const fromGlobal = Boolean(action.payload?.fromGlobalShortcut);
        toggleLike(currentTrack.id, {
          onSuccess: (liked) => {
            if (!fromGlobal) return;
            showToast(
              currentTrack.title || "Song",
              liked ? "checkmark" : "info",
              {
                id: `like-toast-${currentTrack.id}`,
                description: liked
                  ? "Added to favorites"
                  : "Removed from favorites",
              },
            );
          },
        });
      }
      break;
    case "volumeUp":
    case "volumeDown": {
      const current = usePlayerStore.getState().volume;
      const { volumeStep } = useShortcutsStore.getState();
      const direction = action.type === "volumeUp" ? 1 : -1;
      playerEngine.setVolume(stepVolumeGain(current, direction, volumeStep));
      break;
    }
    case "setVolume": {
      if (typeof action.payload?.volume === "number") {
        const next = Math.min(1, Math.max(0, action.payload.volume));
        playerEngine.setVolume(next);
      }
      break;
    }
    case "focusMainWindow":
      break;
  }
}
