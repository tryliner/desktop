import { artistsMatch, parseArtistAndTitle } from "@/shared/media/matching";
import type { SoundCloudSearchHit } from "@/shared/media/soundcloud";
import { searchRelevance } from "./searchRelevance";

const ORIGINAL_UPLOAD_FACTOR = 1.12;
const POPULARITY_WEIGHT = 0.01;
const SOFT_CAP = 0.97;
const OVERFLOW_SLOPE = 0.1;

export function isOriginalUpload(hit: SoundCloudSearchHit): boolean {
  const claimedArtists = [
    hit.publisherArtist,
    parseArtistAndTitle(hit.track.title).artist,
  ].filter((name): name is string => Boolean(name));
  return (
    claimedArtists.length > 0 &&
    claimedArtists.every((name) => artistsMatch(name, hit.uploader))
  );
}

export function soundCloudHitScore(
  query: string,
  hit: SoundCloudSearchHit,
  rank: number,
): number {
  const relevance = searchRelevance(query, hit.track, rank);
  const origin = isOriginalUpload(hit) ? ORIGINAL_UPLOAD_FACTOR : 1;
  const raw =
    relevance * origin + POPULARITY_WEIGHT * Math.log10(hit.plays + 1);
  return raw > SOFT_CAP ? SOFT_CAP + (raw - SOFT_CAP) * OVERFLOW_SLOPE : raw;
}
