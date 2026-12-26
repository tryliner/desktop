import {
  coverFromThumbnail,
  getRuns,
  getText,
  isAlbumPlaylistId,
  parseDurationMs,
  videoThumbnailCover,
} from "@liner/ytmusic";
import {
  asArray,
  asRecord,
  collectByKey,
  stringValue,
  type JsonRecord,
} from "@/shared/utils/json";
import {
  isPlayableMusicWatch,
  normalizeBrowseId,
  type YoutubeHomeFeedItem,
} from "./accountHomeFeedTypes";

const TOPIC_SUFFIX = / - Topic$/;

function tileLines(
  tile: JsonRecord,
  metadata: JsonRecord | undefined,
): JsonRecord[] {
  if (metadata) {
    return asArray(metadata.lines).flatMap((line) =>
      asArray(asRecord(asRecord(line)?.lineRenderer)?.items).flatMap((item) => {
        const text = asRecord(asRecord(asRecord(item)?.lineItemRenderer)?.text);
        return text ? [text] : [];
      }),
    );
  }
  const subtitle = asRecord(
    asRecord(asRecord(tile.onLongPressCommand)?.showMenuCommand)?.subtitle,
  );
  return subtitle ? [subtitle] : [];
}

function durationTextOf(
  header: JsonRecord | undefined,
  trackHeader: JsonRecord | undefined,
): string | undefined {
  const overlay = collectByKey(
    header?.thumbnailOverlays,
    "thumbnailOverlayTimeStatusRenderer",
  )[0];
  return getText(asRecord(overlay)?.text) ?? getText(trackHeader?.duration);
}

export function mapTvHomeTile(raw: unknown): YoutubeHomeFeedItem | null {
  const tile = asRecord(asRecord(raw)?.tileRenderer);
  if (!tile) return null;
  const contentType = stringValue(tile.contentType);
  const metadata = asRecord(asRecord(tile.metadata)?.tileMetadataRenderer);
  const header = asRecord(asRecord(tile.header)?.tileHeaderRenderer);
  const trackHeader = asRecord(asRecord(tile.header)?.trackTileHeaderRenderer);
  const title = getText(metadata?.title) ?? getText(trackHeader?.title);
  if (!title) return null;

  const cover = coverFromThumbnail((header ?? trackHeader)?.thumbnail);
  const lines = tileLines(tile, metadata);
  const firstRuns = getRuns(lines[0]);
  const firstText = getText(lines[0]);
  const select = asRecord(tile.onSelectCommand);
  const browse = asRecord(select?.browseEndpoint);
  const watch = asRecord(select?.watchEndpoint);
  const rawBrowseId = stringValue(browse?.browseId);
  const cleanBrowseId = rawBrowseId
    ? normalizeBrowseId(rawBrowseId)
    : undefined;

  if (
    contentType === "TILE_CONTENT_TYPE_ALBUM" ||
    (rawBrowseId &&
      (rawBrowseId.startsWith("MPREb_") ||
        (cleanBrowseId !== undefined && isAlbumPlaylistId(cleanBrowseId))))
  ) {
    const id = cleanBrowseId ?? stringValue(tile.contentId);
    if (!id) return null;
    const artistName = firstText?.replace(TOPIC_SUFFIX, "");
    return {
      type: "album",
      id,
      title,
      artists: artistName ? [{ id: null, name: artistName }] : [],
      ...(cover ? { cover } : {}),
    };
  }

  if (contentType === "TILE_CONTENT_TYPE_PLAYLIST") {
    const id = cleanBrowseId ?? stringValue(tile.contentId);
    if (!id) return null;
    return {
      type: "playlist",
      id,
      title,
      ...(firstText ? { author: firstText } : {}),
      ...(cover ? { cover } : {}),
    };
  }

  if (
    contentType === "TILE_CONTENT_TYPE_VIDEO" ||
    stringValue(watch?.videoId)
  ) {
    const videoId = stringValue(watch?.videoId) ?? stringValue(tile.contentId);
    if (!videoId || !isPlayableMusicWatch(watch, firstRuns)) return null;
    const artistName = firstText?.replace(TOPIC_SUFFIX, "");
    const artistBrowseId = stringValue(
      asRecord(asRecord(firstRuns[0]?.navigationEndpoint)?.browseEndpoint)
        ?.browseId,
    );
    const durationText = durationTextOf(header, trackHeader);
    const durationMs = durationText
      ? (parseDurationMs(durationText) ?? null)
      : null;
    return {
      type: "track",
      track: {
        id: videoId,
        title,
        artists: artistName
          ? [{ id: artistBrowseId ?? null, name: artistName }]
          : [{ id: null, name: "Unknown Artist" }],
        durationMs,
        cover: cover ?? videoThumbnailCover(videoId),
      },
    };
  }

  return null;
}
