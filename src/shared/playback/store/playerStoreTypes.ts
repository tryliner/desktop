import type { Track } from "@/shared/types";
import type { EqCustomPreset } from "../engine/equalizer";
import type {
  TrackAudioOverrides,
  TrackEqOverride,
  TrackSpeedPitchOverride,
} from "../engine/trackAudioOverrides";

export type RepeatMode = "off" | "all" | "one";
export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";
export type MiniPlayerStyle = "default" | "rounded";
export type AudioQuality = "low" | "standard" | "high" | "lossless";
export type TrackDoubleClickBehavior = "play" | "next" | "queue";
export type DefaultPlaybackContext = "resume" | "empty";
export type AccentVariant =
  | "default"
  | "spotify"
  | "discord"
  | "telegram"
  | "aurora"
  | "sunset"
  | "ocean"
  | "forest"
  | "berry"
  | "carbon"
  | "pixel"
  | "scanlines"
  | "vhs";

export interface RoomSeat {
  host: boolean;
  control: boolean;
  muted: boolean;
  live: boolean;
  playing: boolean;
  name: string;
  others: number;
}

export interface TransportState {
  room: RoomSeat | null;
  transportLocked: boolean;
  status: PlayerStatus;
  playbackMode: "hls" | "mp3" | null;
  error: string | null;
}

export interface TimelineState {
  positionMs: number;
  durationMs: number;
}

export interface QueueState {
  queue: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  playbackContext: string | null;
  playbackContextCover: string | null;
  queueLocked: boolean;
}

export interface SessionState {
  volume: number;
  repeat: RepeatMode;
  shuffle: boolean;
  audioQuality: AudioQuality;
  miniPlayerStyle: MiniPlayerStyle;
  accentVariant: AccentVariant;
  audioOutputDeviceId: string;
  pauseOnDeviceChange: boolean;
  autoplaySimilar: boolean;
  trackDoubleClickBehavior: TrackDoubleClickBehavior;
  defaultPlaybackContext: DefaultPlaybackContext;
  fullscreen: boolean;
  playbackRate: number;
  pitchSemitones: number;
  isPitchLinked: boolean;
  keepSpeedAcrossTracks: boolean;
  isReverbEnabled: boolean;
  reverbLevel: number;
  isEqEnabled: boolean;
  eqGains: number[];
  eqCustomPresets: EqCustomPreset[];
  globalSpeedPitch: TrackSpeedPitchOverride;
  globalEq: TrackEqOverride;
  trackAudioOverrides: TrackAudioOverrides;
}

export type PlayerState = TransportState &
  TimelineState &
  QueueState &
  SessionState;

export type PlayerCommand =
  | {
      type: "PLAY_REQUESTED";
      track: Track;
      queue?: Track[];
      context?: string | null;
      contextCover?: string | null;
    }
  | { type: "PAUSE_REQUESTED" }
  | { type: "RESUME_REQUESTED" }
  | { type: "SEEK_COMMITTED"; positionMs: number }
  | { type: "SKIP_NEXT"; isAutoEnd?: boolean }
  | { type: "SKIP_PREVIOUS" }
  | { type: "SET_VOLUME"; volume: number }
  | { type: "SET_PLAYBACK_RATE"; rate: number }
  | { type: "SET_PITCH_SEMITONES"; semitones: number }
  | { type: "SET_REVERB_ENABLED"; enabled: boolean }
  | { type: "SET_REVERB_LEVEL"; level: number }
  | { type: "TOGGLE_PLAY_PAUSE" };

export interface PlayerStore extends PlayerState {
  /** null outside a room. Room audio never replaces personal preferences. */
  roomSpeedLocked: boolean | null;
  dispatch: (command: PlayerCommand) => void;
  setStatus: (status: PlayerStatus, error?: string | null) => void;
  setPosition: (positionMs: number) => void;
  setDuration: (durationMs: number) => void;
  setPlaybackMode: (mode: "hls" | "mp3" | null) => void;
  setRepeat: (mode: RepeatMode) => void;
  setShuffle: (shuffle: boolean) => void;
  setVolume: (volume: number) => void;
  setCurrentTrack: (track: Track | null, index: number) => void;
  setQueue: (queue: Track[]) => void;
  setQueueLocked: (queueLocked: boolean) => void;
  setPlaybackContext: (context: string | null) => void;
  setPlaybackContextCover: (cover: string | null) => void;
  setAudioQuality: (quality: AudioQuality) => void;
  setMiniPlayerStyle: (style: MiniPlayerStyle) => void;
  setAccentVariant: (variant: AccentVariant) => void;
  setAudioOutputDeviceId: (deviceId: string) => void;
  setPauseOnDeviceChange: (value: boolean) => void;
  setAutoplaySimilar: (value: boolean) => void;
  setTrackDoubleClickBehavior: (value: TrackDoubleClickBehavior) => void;
  setDefaultPlaybackContext: (value: DefaultPlaybackContext) => void;
  setFullscreen: (value: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setPitchSemitones: (semitones: number) => void;
  setIsPitchLinked: (linked: boolean) => void;
  setKeepSpeedAcrossTracks: (keep: boolean) => void;
  setIsReverbEnabled: (enabled: boolean) => void;
  setReverbLevel: (level: number) => void;
  setIsEqEnabled: (enabled: boolean) => void;
  setEqGains: (gains: number[]) => void;
  setEqCustomPresets: (presets: EqCustomPreset[]) => void;
  setTrackSpeedPitchSaved: (saved: boolean) => void;
  setTrackEqSaved: (saved: boolean) => void;
  applyTrackAudioSettings: (trackId: string, isNewTrack: boolean) => void;
  resetSpeedAndPitch: () => void;
  clearQueue: () => void;
  resetPlayback: () => void;
}
