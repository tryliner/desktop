import type { Track } from "@/shared/types";
import { usePlayerStore } from "../store/playerStore";
import { bestEffort } from "@/shared/lib/bestEffort";

export function setupMediaSessionActions() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator))
    return;

  bestEffort(() => {
    navigator.mediaSession.setActionHandler("play", () => {
      usePlayerStore.getState().dispatch({ type: "RESUME_REQUESTED" });
    });
    navigator.mediaSession.setActionHandler("pause", () => {
      usePlayerStore.getState().dispatch({ type: "PAUSE_REQUESTED" });
    });
    navigator.mediaSession.setActionHandler("previoustrack", () => {
      usePlayerStore.getState().dispatch({ type: "SKIP_PREVIOUS" });
    });
    navigator.mediaSession.setActionHandler("nexttrack", () => {
      usePlayerStore.getState().dispatch({ type: "SKIP_NEXT" });
    });
    navigator.mediaSession.setActionHandler("stop", () => {
      usePlayerStore.getState().dispatch({ type: "PAUSE_REQUESTED" });
    });
    const seekBy = (deltaSeconds: number) => {
      const st = usePlayerStore.getState();
      const max = st.durationMs > 0 ? st.durationMs : Number.POSITIVE_INFINITY;
      const next = Math.min(
        max,
        Math.max(0, st.positionMs + deltaSeconds * 1000),
      );
      st.dispatch({ type: "SEEK_COMMITTED", positionMs: Math.round(next) });
    };
    navigator.mediaSession.setActionHandler("seekbackward", (details) => {
      seekBy(-(details.seekOffset ?? 10));
    });
    navigator.mediaSession.setActionHandler("seekforward", (details) => {
      seekBy(details.seekOffset ?? 10);
    });
    navigator.mediaSession.setActionHandler("seekto", (details) => {
      if (details.seekTime !== undefined && !Number.isNaN(details.seekTime)) {
        usePlayerStore.getState().dispatch({
          type: "SEEK_COMMITTED",
          positionMs: Math.round(details.seekTime * 1000),
        });
      }
    });
  });
}

export function syncMediaSessionState(status: string, muted = false) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator))
    return;
  bestEffort(() => {
    navigator.mediaSession.playbackState =
      !muted && (status === "playing" || status === "loading")
        ? "playing"
        : muted || status === "paused"
          ? "paused"
          : "none";
    if (status === "idle") navigator.mediaSession.metadata = null;
  });
}

export function syncMediaSessionPosition(audio: HTMLAudioElement) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator))
    return;
  const ms = navigator.mediaSession as MediaSession & {
    setPositionState?: (state?: MediaPositionState) => void;
  };
  if (typeof ms.setPositionState !== "function") return;
  const duration = audio.duration;
  if (!Number.isFinite(duration) || duration <= 0) return;
  bestEffort(() => {
    ms.setPositionState({
      duration,
      playbackRate: audio.playbackRate > 0 ? audio.playbackRate : 1,
      position: Math.min(duration, Math.max(0, audio.currentTime || 0)),
    });
  });
}

export function updateMediaSessionMetadata(track: Track | null) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator))
    return;
  if (!track) {
    navigator.mediaSession.metadata = null;
    return;
  }

  bestEffort(() => {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artists,
      album: (track as { albumTitle?: string }).albumTitle || "Liner",
      artwork: track.coverUrl
        ? [
            { src: track.coverUrl, sizes: "96x96", type: "image/jpeg" },
            { src: track.coverUrl, sizes: "256x256", type: "image/jpeg" },
            { src: track.coverUrl, sizes: "512x512", type: "image/jpeg" },
          ]
        : [],
    });
  });
}
