import { FLAT_EQ, normalizeEqGains } from "./equalizer";

export interface TrackSpeedPitchOverride {
  playbackRate: number;
  pitchSemitones: number;
  isPitchLinked: boolean;
  isReverbEnabled: boolean;
  reverbLevel: number;
}

export interface TrackEqOverride {
  isEqEnabled: boolean;
  eqGains: number[];
}

export interface TrackAudioOverride {
  speedPitch?: TrackSpeedPitchOverride;
  eq?: TrackEqOverride;
  updatedAt: number;
}

export type TrackAudioOverrides = Record<string, TrackAudioOverride>;

export const DEFAULT_SPEED_PITCH: TrackSpeedPitchOverride = {
  playbackRate: 1,
  pitchSemitones: 0,
  isPitchLinked: true,
  isReverbEnabled: false,
  reverbLevel: 0.35,
};

export const DEFAULT_EQ: TrackEqOverride = {
  isEqEnabled: false,
  eqGains: [...FLAT_EQ],
};

export const MAX_TRACK_AUDIO_OVERRIDES = 1000;

function clampRate(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(2, Math.max(0.5, value));
}

function clampPitch(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(12, Math.max(-12, value));
}

function clampReverbLevel(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0.35;
  return Math.min(1, Math.max(0, value));
}

export function normalizeSpeedPitchOverride(
  raw: unknown,
): TrackSpeedPitchOverride | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const record = raw as Partial<TrackSpeedPitchOverride>;
  return {
    playbackRate: clampRate(record.playbackRate),
    pitchSemitones: clampPitch(record.pitchSemitones),
    isPitchLinked:
      typeof record.isPitchLinked === "boolean" ? record.isPitchLinked : true,
    isReverbEnabled:
      typeof record.isReverbEnabled === "boolean"
        ? record.isReverbEnabled
        : false,
    reverbLevel: clampReverbLevel(record.reverbLevel),
  };
}

export function normalizeEqOverride(raw: unknown): TrackEqOverride | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const record = raw as Partial<TrackEqOverride>;
  return {
    isEqEnabled:
      typeof record.isEqEnabled === "boolean" ? record.isEqEnabled : false,
    eqGains: normalizeEqGains(record.eqGains),
  };
}

function pruneOverrides(
  overrides: TrackAudioOverrides,
  maxEntries = MAX_TRACK_AUDIO_OVERRIDES,
): TrackAudioOverrides {
  const entries = Object.entries(overrides);
  if (entries.length <= maxEntries) return overrides;
  entries.sort((left, right) => right[1].updatedAt - left[1].updatedAt);
  return Object.fromEntries(entries.slice(0, maxEntries));
}

export function normalizeTrackAudioOverrides(
  raw: unknown,
): TrackAudioOverrides {
  if (!raw || typeof raw !== "object") return {};
  const result: TrackAudioOverrides = {};
  for (const [trackId, entry] of Object.entries(raw)) {
    if (!trackId || !entry || typeof entry !== "object") continue;
    const record = entry as Partial<TrackAudioOverride>;
    const speedPitch = normalizeSpeedPitchOverride(record.speedPitch);
    const eq = normalizeEqOverride(record.eq);
    if (!speedPitch && !eq) continue;
    const updatedAt =
      typeof record.updatedAt === "number" && Number.isFinite(record.updatedAt)
        ? record.updatedAt
        : 0;
    result[trackId] = {
      ...(speedPitch ? { speedPitch } : {}),
      ...(eq ? { eq } : {}),
      updatedAt,
    };
  }
  return pruneOverrides(result);
}

export function upsertTrackSpeedPitchOverride(
  overrides: TrackAudioOverrides,
  trackId: string,
  speedPitch: TrackSpeedPitchOverride,
): TrackAudioOverrides {
  const existing = overrides[trackId];
  return pruneOverrides({
    ...overrides,
    [trackId]: {
      ...existing,
      speedPitch: { ...speedPitch },
      updatedAt: Date.now(),
    },
  });
}

export function upsertTrackEqOverride(
  overrides: TrackAudioOverrides,
  trackId: string,
  eq: TrackEqOverride,
): TrackAudioOverrides {
  const existing = overrides[trackId];
  return pruneOverrides({
    ...overrides,
    [trackId]: {
      ...existing,
      eq: {
        isEqEnabled: eq.isEqEnabled,
        eqGains: normalizeEqGains(eq.eqGains),
      },
      updatedAt: Date.now(),
    },
  });
}

export function removeTrackSpeedPitchOverride(
  overrides: TrackAudioOverrides,
  trackId: string,
): TrackAudioOverrides {
  const existing = overrides[trackId];
  if (!existing?.speedPitch) return overrides;
  if (!existing.eq) {
    const next = { ...overrides };
    delete next[trackId];
    return next;
  }
  return {
    ...overrides,
    [trackId]: {
      eq: existing.eq,
      updatedAt: Date.now(),
    },
  };
}

export function removeTrackEqOverride(
  overrides: TrackAudioOverrides,
  trackId: string,
): TrackAudioOverrides {
  const existing = overrides[trackId];
  if (!existing?.eq) return overrides;
  if (!existing.speedPitch) {
    const next = { ...overrides };
    delete next[trackId];
    return next;
  }
  return {
    ...overrides,
    [trackId]: {
      speedPitch: existing.speedPitch,
      updatedAt: Date.now(),
    },
  };
}
