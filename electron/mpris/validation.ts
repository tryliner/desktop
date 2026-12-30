import type {
  MprisRepeatMode,
  MprisStatePayload,
} from "../../src/features/mpris";
import { MPRIS_MAX_RATE, MPRIS_MIN_RATE } from "./constants.js";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "bigint") {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return null;
}

export function normalizeVolume(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function normalizePlaybackRate(value: number): number {
  return Math.min(MPRIS_MAX_RATE, Math.max(MPRIS_MIN_RATE, value));
}

export function loopStatusFromRepeat(repeat: MprisRepeatMode): string {
  if (repeat === "one") return "Track";
  if (repeat === "all") return "Playlist";
  return "None";
}

export function repeatFromLoopStatus(value: unknown): MprisRepeatMode | null {
  if (value === "Track") return "one";
  if (value === "Playlist") return "all";
  if (value === "None") return "off";
  return null;
}

export function mapPlaybackStatus(
  status: MprisStatePayload["status"],
): "Playing" | "Paused" | "Stopped" {
  if (status === "playing" || status === "loading") return "Playing";
  if (status === "paused") return "Paused";
  return "Stopped";
}

export function clampPositionUs(
  positionUs: number,
  durationUs: number,
): number {
  const nonNegative = Math.max(0, Math.trunc(positionUs));
  if (durationUs > 0) return Math.min(durationUs, nonNegative);
  return nonNegative;
}
