import { useSyncExternalStore } from "react";
import { playerEngine } from "./engine/playerEngine";
import { type PlayerState } from "./store/playerStoreTypes";
import { FLAT_EQ } from "./engine/equalizer";
import { DEFAULT_EQ, DEFAULT_SPEED_PITCH } from "./engine/trackAudioOverrides";

const EMPTY_STATE: PlayerState = {
  status: "idle",
  transportLocked: false,
  room: null,
  queue: [],
  currentIndex: -1,
  currentTrack: null,
  positionMs: 0,
  durationMs: 0,
  volume: 1,
  repeat: "off",
  shuffle: false,
  error: null,
  playbackMode: null,
  playbackContext: null,
  playbackContextCover: null,
  queueLocked: false,
  audioQuality: "high",
  miniPlayerStyle: "default",
  accentVariant: "default",
  audioOutputDeviceId: "default",
  pauseOnDeviceChange: true,
  autoplaySimilar: true,
  trackDoubleClickBehavior: "play",
  defaultPlaybackContext: "resume",
  fullscreen: false,
  playbackRate: 1,
  pitchSemitones: 0,
  isPitchLinked: true,
  keepSpeedAcrossTracks: true,
  isReverbEnabled: false,
  reverbLevel: 0.35,
  isEqEnabled: false,
  eqGains: FLAT_EQ,
  eqCustomPresets: [],
  globalSpeedPitch: DEFAULT_SPEED_PITCH,
  globalEq: DEFAULT_EQ,
  trackAudioOverrides: {},
};

export function usePlayerState(): PlayerState {
  return useSyncExternalStore(
    (onStoreChange) => playerEngine.subscribe(onStoreChange),
    () => playerEngine.getSnapshot(),
    () => EMPTY_STATE,
  );
}
