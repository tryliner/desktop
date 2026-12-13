export const CROSSFADE_MIN_SECONDS = 1;
export const CROSSFADE_MAX_SECONDS = 15;
export const CROSSFADE_DEFAULT_SECONDS = 6;

const MIN_TRACK_PADDING_MS = 5000;
const MIN_REMAINING_MS = 250;

export function clampCrossfadeSeconds(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return CROSSFADE_DEFAULT_SECONDS;
  }
  return Math.min(
    CROSSFADE_MAX_SECONDS,
    Math.max(CROSSFADE_MIN_SECONDS, Math.round(value)),
  );
}

export type CrossfadeCheck = {
  seconds: number;
  positionMs: number;
  durationMs: number;
  playing: boolean;
  repeatOne: boolean;
  hasNext: boolean;
  started: boolean;
};

export function shouldStartCrossfade(check: CrossfadeCheck): boolean {
  if (check.seconds <= 0 || check.started || !check.playing) return false;
  if (check.repeatOne || !check.hasNext) return false;
  if (!Number.isFinite(check.durationMs) || check.durationMs <= 0) return false;
  const fadeMs = check.seconds * 1000;
  if (check.durationMs < fadeMs * 2 + MIN_TRACK_PADDING_MS) return false;
  const remainingMs = check.durationMs - check.positionMs;
  return remainingMs > MIN_REMAINING_MS && remainingMs <= fadeMs;
}

export function fadeOutGain(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.cos((p * Math.PI) / 2);
}

export type CrossfadeTailStart = {
  src: string;
  positionSec: number;
  syncTo: () => number;
  volume: number;
  playback: () => {
    rate: number;
    preservesPitch: boolean;
    semitones: number;
  };
  deviceId: string;
};
