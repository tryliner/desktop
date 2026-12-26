import type { Cover, TrackArtist } from "@liner/ytmusic";
import { isAlbumPlaylistId, runsToArtists } from "@liner/ytmusic";
import { asRecord, stringValue, type JsonRecord } from "@/shared/utils/json";
import {
  ALBUM_SUBTITLE_NOISE,
  PLAYLIST_SUBTITLE_NOISE,
  normalizeBrowseId,
  pageTypeOf,
  plainSubtitleText,
  yearFromSubtitle,
  type YoutubeHomeFeedItem,
} from "./accountHomeFeedTypes";

export function findEndpoint(
  candidates: unknown[],
  endpointKey: "browseEndpoint" | "watchEndpoint",
  idKey: "browseId" | "videoId",
): JsonRecord | undefined {
  for (const candidate of candidates) {
    const endpoint = asRecord(asRecord(candidate)?.[endpointKey]);
    if (stringValue(endpoint?.[idKey])) return endpoint;
  }
  return undefined;
}

export function overlayPlayEndpoint(renderer: JsonRecord): unknown {
  const overlay = asRecord(
    asRecord(
      asRecord(renderer.thumbnailOverlay ?? renderer.overlay)
        ?.musicItemThumbnailOverlayRenderer,
    )?.content,
  );
  return asRecord(overlay?.musicPlayButtonRenderer)?.playNavigationEndpoint;
}

export function resolveArtists(
  subtitleRuns: JsonRecord[],
  emptyFallback?: TrackArtist,
): TrackArtist[] {
  const linked = runsToArtists(subtitleRuns);
  if (linked.length > 0) return linked;
  const plain = plainSubtitleText(subtitleRuns, ALBUM_SUBTITLE_NOISE);
  if (plain) return [{ id: null, name: plain }];
  return emptyFallback ? [emptyFallback] : [];
}

export function mapCollectionFromBrowse(
  browse: JsonRecord,
  title: string,
  subtitleRuns: JsonRecord[],
  cover: Cover | undefined,
  explicit: boolean,
): YoutubeHomeFeedItem | null {
  const browseId = stringValue(browse.browseId);
  if (!browseId) return null;
  const pageType = pageTypeOf(browse);
  const id = normalizeBrowseId(browseId);
  if (
    pageType === "MUSIC_PAGE_TYPE_ALBUM" ||
    browseId.startsWith("MPREb_") ||
    isAlbumPlaylistId(id)
  ) {
    const year = yearFromSubtitle(subtitleRuns);
    return {
      type: "album",
      id,
      title,
      artists: resolveArtists(subtitleRuns),
      ...(year ? { year } : {}),
      ...(cover ? { cover } : {}),
      ...(explicit ? { explicit: true } : {}),
    };
  }
  if (pageType !== "MUSIC_PAGE_TYPE_PLAYLIST") return null;
  const author = plainSubtitleText(subtitleRuns, PLAYLIST_SUBTITLE_NOISE);
  return {
    type: "playlist",
    id,
    title,
    ...(author ? { author } : {}),
    ...(cover ? { cover } : {}),
  };
}
