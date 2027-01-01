import type { PlaybackSound } from "@/shared/realtime/protocol";
import { soundOf } from "../engine/sound";
import { usePlayerStore } from "../store/playerStore";
import { outputOf } from "./devices";
import { usePlaybackLink } from "./index";

export function useSound(): { sound: PlaybackSound; ready: boolean } {
  const view = usePlaybackLink();
  const own = usePlayerStore(soundOf);
  if (view.role !== "remote") return { sound: own, ready: true };
  const far = outputOf(view)?.sound;
  return { sound: far ?? own, ready: !!far };
}
