import type {
  MprisRepeatMode,
  MprisStatePayload,
  MprisTrackInfo,
} from "../../src/features/mpris";
import {
  isFiniteNumber,
  isRecord,
  normalizePlaybackRate,
} from "./validation.js";

export interface ParsedState {
  status: MprisStatePayload["status"];
  track: MprisTrackInfo | null;
  positionMs: number;
  durationMs: number;
  volume: number;
  playbackRate?: number;
  shuffle?: boolean;
  repeat?: MprisRepeatMode;
  explicitSeek?: boolean;
  volumeAckId?: number;
  handledVolumeActionId?: number;
}

const STATUS_VALUES: readonly MprisStatePayload["status"][] = [
  "playing",
  "paused",
  "loading",
  "buffering",
  "idle",
  "error",
];
const REPEAT_VALUES: readonly MprisRepeatMode[] = ["off", "all", "one"];

function parseTrack(raw: unknown): MprisTrackInfo | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  const { id, title, artist, album, coverUrl, durationMs } = raw;
  if (
    typeof id !== "string" ||
    !id ||
    typeof title !== "string" ||
    typeof artist !== "string"
  ) {
    return undefined;
  }
  if (album !== undefined && album !== null && typeof album !== "string") {
    return undefined;
  }
  if (
    coverUrl !== undefined &&
    coverUrl !== null &&
    typeof coverUrl !== "string"
  ) {
    return undefined;
  }
  if (
    durationMs !== undefined &&
    durationMs !== null &&
    (!isFiniteNumber(durationMs) || durationMs < 0)
  ) {
    return undefined;
  }
  return {
    id,
    title,
    artist,
    album: typeof album === "string" && album ? album : undefined,
    coverUrl: typeof coverUrl === "string" && coverUrl ? coverUrl : undefined,
    durationMs: isFiniteNumber(durationMs) ? durationMs : undefined,
  };
}

function hasValidMetadata(raw: Record<string, unknown>): boolean {
  if (
    raw.playbackRate !== undefined &&
    (!isFiniteNumber(raw.playbackRate) || raw.playbackRate <= 0)
  ) {
    return false;
  }
  if (raw.shuffle !== undefined && typeof raw.shuffle !== "boolean") {
    return false;
  }
  if (
    raw.repeat !== undefined &&
    (typeof raw.repeat !== "string" ||
      !REPEAT_VALUES.includes(raw.repeat as MprisRepeatMode))
  ) {
    return false;
  }
  if (raw.explicitSeek !== undefined && typeof raw.explicitSeek !== "boolean") {
    return false;
  }
  for (const key of ["volumeAckId", "handledVolumeActionId"] as const) {
    const value = raw[key];
    if (
      value !== undefined &&
      (!isFiniteNumber(value) || value < 0 || !Number.isInteger(value))
    ) {
      return false;
    }
  }
  return true;
}

export function parseState(raw: unknown): ParsedState | null {
  if (!isRecord(raw)) return null;
  const status = raw.status;
  if (
    typeof status !== "string" ||
    !STATUS_VALUES.includes(status as MprisStatePayload["status"])
  ) {
    return null;
  }
  if (
    !isFiniteNumber(raw.positionMs) ||
    !isFiniteNumber(raw.durationMs) ||
    raw.durationMs < 0 ||
    !isFiniteNumber(raw.volume)
  ) {
    return null;
  }
  const track = parseTrack(raw.track);
  if (track === undefined || !hasValidMetadata(raw)) return null;
  return {
    status: status as MprisStatePayload["status"],
    track,
    positionMs: Math.max(0, raw.positionMs),
    durationMs: raw.durationMs,
    volume: raw.volume,
    playbackRate: isFiniteNumber(raw.playbackRate)
      ? normalizePlaybackRate(raw.playbackRate)
      : undefined,
    shuffle: typeof raw.shuffle === "boolean" ? raw.shuffle : undefined,
    repeat:
      typeof raw.repeat === "string"
        ? (raw.repeat as MprisRepeatMode)
        : undefined,
    explicitSeek: raw.explicitSeek === true ? true : undefined,
    volumeAckId: isFiniteNumber(raw.volumeAckId) ? raw.volumeAckId : undefined,
    handledVolumeActionId: isFiniteNumber(raw.handledVolumeActionId)
      ? raw.handledVolumeActionId
      : undefined,
  };
}
