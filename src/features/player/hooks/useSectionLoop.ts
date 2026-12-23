import { useEffect } from "react";
import { playerEngine } from "../engine/playerEngine";
import { usePlayerStore } from "../store/playerStore";
import { useSectionLoopStore } from "../store/sectionLoopStore";

const TIMER_WINDOW_MS = 500;
const TRACK_END_GUARD_MS = 300;

export function useSectionLoop(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const check = () => {
      if (timer) clearTimeout(timer);
      timer = null;

      const { section } = useSectionLoopStore.getState();
      const { status, positionMs, durationMs, playbackRate } =
        usePlayerStore.getState();
      if (status !== "playing" || !section || section.endMs === null) return;

      const { startMs } = section;
      const endMs =
        durationMs > 0
          ? Math.min(section.endMs, durationMs - TRACK_END_GUARD_MS)
          : section.endMs;
      if (startMs >= endMs) return;

      const leftMs = (endMs - positionMs) / playbackRate;
      if (leftMs <= 0) playerEngine.seek(startMs);
      else if (leftMs <= TIMER_WINDOW_MS)
        timer = setTimeout(() => playerEngine.seek(startMs), leftMs);
    };

    const stopPlayer = usePlayerStore.subscribe((state, prev) => {
      if (state.currentTrack?.id !== prev.currentTrack?.id) {
        useSectionLoopStore.getState().clear();
      }
      check();
    });
    const stopSection = useSectionLoopStore.subscribe(check);

    return () => {
      stopPlayer();
      stopSection();
      if (timer) clearTimeout(timer);
    };
  }, []);
}
