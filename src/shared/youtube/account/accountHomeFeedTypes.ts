import type { Cover, Track, TrackArtist } from "@liner/ytmusic";
import { parseDurationMs } from "@liner/ytmusic";
import { asRecord, stringValue, type JsonRecord } from "@/shared/utils/json";

export type YoutubeHomeFeedItem =
  | { type: "track"; track: Track }
  | {
      type: "album";
      id: string;
      title: string;
      artists: TrackArtist[];
      year?: number;
      cover?: Cover;
      explicit?: boolean;
    }
  | {
      type: "playlist";
      id: string;
      title: string;
      author?: string;
      cover?: Cover;
    };

export interface YoutubeHomeFeedShelf {
  title: string;
  items: YoutubeHomeFeedItem[];
}

export const GREYED_OUT = "MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT";
export const ALBUM_SUBTITLE_NOISE = /^(album|single|ep|song|video|\d{4})$/i;
export const PLAYLIST_SUBTITLE_NOISE =
  /^(playlist|auto playlist|mix|radio|\d[\d,.]*\s*(songs?|tracks?|videos?))$/i;

const ALLOWED_MUSIC_VIDEO_TYPES = new Set([
  "MUSIC_VIDEO_TYPE_ATV",
  "MUSIC_VIDEO_TYPE_OMV",
  "MUSIC_VIDEO_TYPE_UGC",
  "MUSIC_VIDEO_TYPE_PRIVATELY_OWNED_TRACK",
]);
const NON_MUSIC_LABELS = new Set(["podcast", "episode", "audiobook"]);

export function homeFeedItemKey(item: YoutubeHomeFeedItem): string {
  return `${item.type}:${item.type === "track" ? item.track.id : item.id}`;
}

export function normalizeBrowseId(browseId: string): string {
  return browseId.replace(/^VL/, "");
}

export function pageTypeOf(
  endpoint: JsonRecord | undefined,
): string | undefined {
  const config = asRecord(
    asRecord(endpoint?.browseEndpointContextSupportedConfigs)
      ?.browseEndpointContextMusicConfig,
  );
  return stringValue(config?.pageType);
}

function musicVideoTypeOf(watch: JsonRecord | undefined): string | undefined {
  const config = asRecord(
    asRecord(watch?.watchEndpointMusicSupportedConfigs)
      ?.watchEndpointMusicConfig,
  );
  return stringValue(config?.musicVideoType);
}

function splitSubtitleSegments(runs: JsonRecord[]): string[] {
  return runs
    .map((run) => stringValue(run.text) ?? "")
    .join("")
    .split("•")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function isPlayableMusicWatch(
  watch: JsonRecord | undefined,
  subtitleRuns: JsonRecord[],
): boolean {
  const videoType = musicVideoTypeOf(watch);
  if (videoType && !ALLOWED_MUSIC_VIDEO_TYPES.has(videoType)) return false;
  const firstSegment = splitSubtitleSegments(subtitleRuns)[0]?.toLowerCase();
  if (firstSegment && NON_MUSIC_LABELS.has(firstSegment)) return false;
  return true;
}

export function plainSubtitleText(
  runs: JsonRecord[],
  noisePattern: RegExp,
): string | undefined {
  return splitSubtitleSegments(runs).find(
    (part) =>
      !noisePattern.test(part) &&
      parseDurationMs(part) === undefined &&
      !/^\d[\d.,]*[KMB]?\s*(views|plays)$/i.test(part),
  );
}

export function yearFromSubtitle(runs: JsonRecord[]): number | undefined {
  const match = runs.find(
    (run) => typeof run.text === "string" && /^\d{4}$/.test(run.text.trim()),
  );
  return match && typeof match.text === "string"
    ? Number(match.text.trim())
    : undefined;
}

export function durationFromSubtitle(runs: JsonRecord[]): number | null {
  for (const run of runs) {
    const duration =
      typeof run.text === "string" ? parseDurationMs(run.text) : undefined;
    if (duration !== undefined) return duration;
  }
  return null;
}
