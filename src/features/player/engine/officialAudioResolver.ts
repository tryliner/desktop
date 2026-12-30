import { searchRaw } from "@/shared/youtube";
import { isAbortError } from "@/shared/utils/abort";
import type { PlayableTrack } from "./playbackStream";
import {
  hasMusicVideoTitleTag,
  isOfficialAudioCandidate,
  stripVideoSuffix,
  trackArtistsOf,
} from "./officialAudioMatch";

export { hasMusicVideoTitleTag, stripVideoSuffix };

const MAX_CACHE_ENTRIES = 500;
const officialAudioCache = new Map<string, string | null>();

function remember(videoId: string, officialId: string | null): void {
  if (officialAudioCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = officialAudioCache.keys().next().value;
    if (oldest !== undefined) officialAudioCache.delete(oldest);
  }
  officialAudioCache.set(videoId, officialId);
}

export function getCachedOfficialAudioVersion(
  videoId: string,
): string | null | undefined {
  return officialAudioCache.get(videoId);
}

export function clearOfficialAudioCache(): void {
  officialAudioCache.clear();
}

export async function findOfficialAudioVersion(
  track: PlayableTrack,
  rowVideoId: string,
  signal?: AbortSignal,
): Promise<string | null> {
  if (officialAudioCache.has(rowVideoId)) {
    return officialAudioCache.get(rowVideoId) ?? null;
  }
  const artists = trackArtistsOf(track);
  const primary = artists[0];
  if (!primary || !track.title.trim()) return null;

  const cleanTitle = stripVideoSuffix(
    track.title,
    artists.map((artist) => artist.name),
  );
  if (!cleanTitle) return null;

  try {
    const results = await searchRaw(
      `${cleanTitle} ${primary.name}`,
      "track",
      signal,
    );
    const matches = results.filter((result) =>
      isOfficialAudioCandidate(
        result,
        cleanTitle,
        artists,
        track.durationMs,
        rowVideoId,
      ),
    );
    matches.sort((a, b) => {
      const aConfirmed = a.isMusicVideo === false ? 0 : 1;
      const bConfirmed = b.isMusicVideo === false ? 0 : 1;
      if (aConfirmed !== bConfirmed) return aConfirmed - bConfirmed;
      return (
        Math.abs((a.durationMs ?? 0) - track.durationMs) -
        Math.abs((b.durationMs ?? 0) - track.durationMs)
      );
    });
    const bestId = matches[0]?.id ?? null;
    remember(rowVideoId, bestId);
    return bestId;
  } catch (error) {
    if (isAbortError(error, signal)) throw error;
    return null;
  }
}
