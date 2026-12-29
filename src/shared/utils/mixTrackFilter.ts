export const MAX_MIX_TRACK_DURATION_MS = 7 * 60 * 1000;

const COMPILATION_MIX_TITLE_RE =
  /\b(?:\d+\s*(?:hr|hour|min)s?\s*(?:mix|playlist|compilation)|non[\s-]?stop\s*(?:mix|hits|songs)|mega[\s-]?mix|continuous\s*mix|full\s*(?:album|mixtape)|dj\s*set|mashup\s*mix|medley\s*mix|\d+\s*songs?\s*(?:in\s*1|mix))\b/i;

export interface MixTrackCandidate {
  durationMs?: number | null;
  durationSec?: number | null;
  title?: string;
}

export function resolveTrackDurationMs(
  track: MixTrackCandidate | null | undefined,
): number | null {
  if (!track) return null;
  if (
    typeof track.durationMs === "number" &&
    Number.isFinite(track.durationMs) &&
    track.durationMs > 0
  ) {
    return track.durationMs;
  }
  if (
    typeof track.durationSec === "number" &&
    Number.isFinite(track.durationSec) &&
    track.durationSec > 0
  ) {
    return Math.round(track.durationSec * 1000);
  }
  return null;
}

/**
 * Mixes should contain individual songs rather than long multi-track
 * compilations or DJ megamixes (> 7 minutes).
 */
export function isAllowedMixTrack(
  track: MixTrackCandidate | null | undefined,
  maxDurationMs: number = MAX_MIX_TRACK_DURATION_MS,
): boolean {
  if (!track) return false;
  const durationMs = resolveTrackDurationMs(track);
  if (durationMs !== null && durationMs > maxDurationMs) {
    return false;
  }
  if (
    typeof track.title === "string" &&
    COMPILATION_MIX_TITLE_RE.test(track.title)
  ) {
    return false;
  }
  return true;
}

export function filterMixTracks<T extends MixTrackCandidate>(
  tracks: readonly T[],
  maxDurationMs: number = MAX_MIX_TRACK_DURATION_MS,
): T[] {
  return tracks.filter((track) => isAllowedMixTrack(track, maxDurationMs));
}
