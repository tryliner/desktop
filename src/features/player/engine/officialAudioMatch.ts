import type { SearchResult } from "@/shared/contracts";
import type { PlayableTrack } from "./playbackStream";

const MAX_LONGER_MS = 15_000;
const MAX_SHORTER_MS = 90_000;
const MIN_DURATION_RATIO = 0.5;

export type SongCandidate = Extract<SearchResult, { type: "track" }>;
export interface ArtistRef {
  id?: string;
  name: string;
}

const VIDEO_TAG_PATTERN =
  /(?:\(|\[|\|)\s*(?:official\s+)?(?:(?:music|lyric|hd|4k|hq)\s+)*video(?:\s+(?:hd|4k|hq))?\s*(?:\)|\])?/i;

const VIDEO_SUFFIX_PATTERNS = [
  /\s*(?:\(|\[)\s*(?:official\s+)?(?:(?:music|lyric|hd|4k|hq)\s+)*(?:video|audio|visualizer|mv|m\/v)(?:\s+(?:hd|4k|hq))?\s*(?:\)|\])/gi,
  /\s*(?:\||-)\s*official\s+(?:(?:music|lyric|hd|4k|hq)\s+)?video\s*$/gi,
];

const FEATURING_PATTERN =
  /\s*(?:(?:\(|\[)\s*(?:feat\.?|ft\.?|featuring)\s+[^)\]]*(?:\)|\])|(?:feat\.?|ft\.?|featuring)\s+.+$)/gi;

const VERSION_QUALIFIERS =
  "remix|live|acoustic|instrumental|karaoke|cover|slowed|sped up|speed up|nightcore|8d|clean|radio edit|demo|unplugged|acapella|a cappella|mashup".split(
    "|",
  );

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hasMusicVideoTitleTag(title: string): boolean {
  return VIDEO_TAG_PATTERN.test(title);
}

export function stripVideoSuffix(
  title: string,
  artistNames: readonly string[] = [],
): string {
  let cleaned = title.trim();
  for (const pattern of VIDEO_SUFFIX_PATTERNS) {
    cleaned = cleaned.replace(pattern, " ");
  }
  for (const artist of artistNames) {
    const trimmed = artist.trim();
    if (!trimmed) continue;
    const prefix = new RegExp(`^${escapeRegExp(trimmed)}\\s*[-–—:]\\s+`, "i");
    if (prefix.test(cleaned)) {
      cleaned = cleaned.replace(prefix, "");
      break;
    }
  }
  return cleaned.replace(/\s+/g, " ").trim();
}

function sameQualifiers(a: string, b: string): boolean {
  const paddedA = ` ${a} `;
  const paddedB = ` ${b} `;
  return VERSION_QUALIFIERS.every(
    (q) => paddedA.includes(` ${q} `) === paddedB.includes(` ${q} `),
  );
}

export function trackArtistsOf(track: PlayableTrack): ArtistRef[] {
  const listed = (track.artistList ?? []).filter((a) => a.name.trim());
  if (listed.length > 0) return listed;
  return track.artists
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({ name }));
}

function isChannelId(id: string | null | undefined): id is string {
  return Boolean(id?.startsWith("UC"));
}

function matchesArtist(
  candidate: SongCandidate,
  artists: readonly ArtistRef[],
): boolean {
  return artists.some((artist) =>
    candidate.artists.some((other) =>
      isChannelId(artist.id) && isChannelId(other.id)
        ? other.id === artist.id
        : normalize(other.name) === normalize(artist.name),
    ),
  );
}

function matchesTitle(sourceClean: string, candidateTitle: string): boolean {
  const srcNorm = normalize(sourceClean);
  const candNorm = normalize(candidateTitle);
  if (!srcNorm || !candNorm || !sameQualifiers(srcNorm, candNorm)) return false;
  if (srcNorm === candNorm) return true;
  const stripFeat = (s: string) => normalize(s.replace(FEATURING_PATTERN, " "));
  const srcBase = stripFeat(sourceClean);
  return Boolean(srcBase && srcBase === stripFeat(candidateTitle));
}

function matchesDuration(
  sourceDurationMs: number,
  candidateDurationMs: number | null,
): boolean {
  if (!candidateDurationMs || candidateDurationMs <= 0) return false;
  if (sourceDurationMs <= 0) return true;
  const minAllowed = Math.max(
    sourceDurationMs - MAX_SHORTER_MS,
    sourceDurationMs * MIN_DURATION_RATIO,
  );
  return (
    candidateDurationMs >= minAllowed &&
    candidateDurationMs <= sourceDurationMs + MAX_LONGER_MS
  );
}

export function isOfficialAudioCandidate(
  result: SearchResult,
  cleanTitle: string,
  artists: readonly ArtistRef[],
  sourceDurationMs: number,
  rowVideoId: string,
): result is SongCandidate {
  return (
    result.type === "track" &&
    result.id !== rowVideoId &&
    result.isMusicVideo !== true &&
    result.audioVariant !== "music-video" &&
    matchesTitle(cleanTitle, result.title) &&
    matchesArtist(result, artists) &&
    matchesDuration(sourceDurationMs, result.durationMs)
  );
}
