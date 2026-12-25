export type MprisStatus =
  "playing" | "paused" | "loading" | "buffering" | "idle" | "error";

export type MprisRepeatMode = "off" | "all" | "one";

export interface MprisTrackInfo {
  id: string;
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
  durationMs?: number;
}

export interface MprisStatePayload {
  status: MprisStatus;
  track: MprisTrackInfo | null;
  positionMs: number;
  durationMs: number;
  /** perceptual 0..1 level, matching the in-app volume slider */
  volume: number;
  playbackRate?: number;
  shuffle?: boolean;
  repeat?: MprisRepeatMode;
}

export type MprisAction =
  | { type: "play" }
  | { type: "pause" }
  | { type: "playPause" }
  | { type: "stop" }
  | { type: "next" }
  | { type: "previous" }
  | { type: "seek"; positionMs: number }
  | { type: "setVolume"; volume: number }
  | { type: "setShuffle"; shuffle: boolean }
  | { type: "setRepeat"; repeat: MprisRepeatMode };
