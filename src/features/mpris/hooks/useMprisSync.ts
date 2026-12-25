import { useEffect, useRef } from "react";
import { playerEngine } from "@/features/player/engine/playerEngine";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { toVolumeGain, toVolumeLevel } from "@/features/player/engine/volume";
import { trackArtistNames } from "@/shared/lib/trackArtistNames";
import type { PlayerState } from "@/features/player/store/playerStore";
import type {
  MprisAction,
  MprisRepeatMode,
  MprisStatePayload,
} from "../contracts";

const PLAYING_RESYNC_DRIFT_MS = 1_500;
const PAUSED_RESYNC_DRIFT_MS = 250;

interface SentPosition {
  positionMs: number;
  at: number;
  rate: number;
  playing: boolean;
}

function toPayload(state: PlayerState): MprisStatePayload {
  const track = state.currentTrack;
  const durationMs = state.durationMs || track?.durationMs || 0;
  const rate =
    Number.isFinite(state.playbackRate) && state.playbackRate > 0
      ? state.playbackRate
      : 1;

  return {
    status: state.status,
    track: track
      ? {
          id: track.id,
          title: track.title,
          artist: trackArtistNames(track),
          ...(track.album?.title ? { album: track.album.title } : {}),
          ...(track.coverUrl ? { coverUrl: track.coverUrl } : {}),
          durationMs: track.durationMs || durationMs,
        }
      : null,
    positionMs: state.positionMs,
    durationMs,
    volume: toVolumeLevel(state.volume),
    playbackRate: rate,
    shuffle: state.shuffle,
    repeat: state.repeat,
  };
}

function hasMeaningfulChange(state: PlayerState, prev: PlayerState): boolean {
  return (
    state.status !== prev.status ||
    state.currentTrack !== prev.currentTrack ||
    state.durationMs !== prev.durationMs ||
    state.volume !== prev.volume ||
    state.playbackRate !== prev.playbackRate ||
    state.shuffle !== prev.shuffle ||
    state.repeat !== prev.repeat
  );
}

function isRepeatMode(value: unknown): value is MprisRepeatMode {
  return value === "off" || value === "all" || value === "one";
}

function applyAction(action: MprisAction): void {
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
      playerEngine.pause();
      break;
    case "next":
      void playerEngine.skipNext();
      break;
    case "previous":
      void playerEngine.skipPrevious();
      break;
    case "seek":
      if (
        typeof action.positionMs === "number" &&
        Number.isFinite(action.positionMs)
      ) {
        playerEngine.seek(Math.max(0, action.positionMs));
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

export function useMprisSync(): void {
  const sentPositionRef = useRef<SentPosition | null>(null);

  useEffect(() => {
    const api =
      typeof window !== "undefined" ? window.linerElectron : undefined;
    if (api?.platform !== "linux" || !api.mprisUpdateState) return;

    let active = true;
    const send = (state = usePlayerStore.getState()) => {
      if (!active) return;
      const payload = toPayload(state);
      const rate = payload.playbackRate ?? 1;
      sentPositionRef.current = {
        positionMs: state.positionMs,
        at: Date.now(),
        rate,
        playing: state.status === "playing",
      };
      api.mprisUpdateState?.(payload);
    };

    send();
    const unsubscribe = usePlayerStore.subscribe((state, prev) => {
      if (hasMeaningfulChange(state, prev)) {
        send(state);
        return;
      }
      if (state.positionMs === prev.positionMs) return;
      const sent = sentPositionRef.current;
      if (!sent) {
        send(state);
        return;
      }
      const expected = sent.playing
        ? sent.positionMs + (Date.now() - sent.at) * sent.rate
        : sent.positionMs;
      const allowedDrift = sent.playing
        ? PLAYING_RESYNC_DRIFT_MS
        : PAUSED_RESYNC_DRIFT_MS;
      if (Math.abs(state.positionMs - expected) > allowedDrift) {
        send(state);
      }
    });

    return () => {
      active = false;
      sentPositionRef.current = null;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const api =
      typeof window !== "undefined" ? window.linerElectron : undefined;
    if (api?.platform !== "linux" || !api.onMprisAction) return;

    return api.onMprisAction((action) => {
      applyAction(action);
    });
  }, []);
}
