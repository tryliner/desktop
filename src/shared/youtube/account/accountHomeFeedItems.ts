import {
  coverFromThumbnail,
  getRuns,
  getText,
  hasExplicitBadge,
  mapInnertubeTrack,
  runsToAlbum,
  videoThumbnailCover,
} from "@liner/ytmusic";
import {
  asArray,
  asRecord,
  stringValue,
  type JsonRecord,
} from "@/shared/utils/json";
import {
  findEndpoint,
  mapCollectionFromBrowse,
  overlayPlayEndpoint,
  resolveArtists,
} from "./accountHomeFeedCollection";
import {
  GREYED_OUT,
  durationFromSubtitle,
  isPlayableMusicWatch,
  type YoutubeHomeFeedItem,
} from "./accountHomeFeedTypes";

function flexColumnText(
  renderer: JsonRecord,
  index: number,
): JsonRecord | undefined {
  const column = asRecord(asArray(renderer.flexColumns)[index]);
  return asRecord(
    asRecord(column?.musicResponsiveListItemFlexColumnRenderer)?.text,
  );
}

export function mapResponsiveListItem(
  raw: unknown,
): YoutubeHomeFeedItem | null {
  const renderer = asRecord(asRecord(raw)?.musicResponsiveListItemRenderer);
  if (!renderer || renderer.musicItemRendererDisplayPolicy === GREYED_OUT) {
    return null;
  }
  const titleText = flexColumnText(renderer, 0);
  const titleRun = getRuns(titleText)[0];
  const subtitleRuns = getRuns(flexColumnText(renderer, 1));
  const endpoints = [
    titleRun?.navigationEndpoint,
    renderer.navigationEndpoint,
    renderer.onTap,
  ];
  const watch = findEndpoint(
    [...endpoints, overlayPlayEndpoint(renderer)],
    "watchEndpoint",
    "videoId",
  );
  const playlistVideoId = stringValue(
    asRecord(renderer.playlistItemData)?.videoId,
  );
  if (watch || playlistVideoId) {
    if (!isPlayableMusicWatch(watch, subtitleRuns)) return null;
    const track = mapInnertubeTrack(raw);
    return track ? { type: "track", track } : null;
  }
  const browse = findEndpoint(endpoints, "browseEndpoint", "browseId");
  const title = getText(titleText) ?? getText(renderer.title);
  if (!browse || !title) return null;
  return mapCollectionFromBrowse(
    browse,
    title,
    subtitleRuns,
    coverFromThumbnail(renderer.thumbnail),
    hasExplicitBadge(renderer),
  );
}

export function mapTwoRowItem(raw: unknown): YoutubeHomeFeedItem | null {
  const item = asRecord(asRecord(raw)?.musicTwoRowItemRenderer);
  if (!item || item.musicItemRendererDisplayPolicy === GREYED_OUT) return null;
  const title = getText(item.title);
  if (!title) return null;
  const titleRun = getRuns(item.title)[0];
  const subtitleRuns = getRuns(item.subtitle);
  const cover = coverFromThumbnail(item.thumbnailRenderer);
  const explicit = hasExplicitBadge(item);
  const endpoints = [
    titleRun?.navigationEndpoint,
    item.navigationEndpoint,
    item.onTap,
  ];
  const browse = findEndpoint(endpoints, "browseEndpoint", "browseId");
  if (browse) {
    return mapCollectionFromBrowse(
      browse,
      title,
      subtitleRuns,
      cover,
      explicit,
    );
  }
  const watch = findEndpoint(
    [...endpoints, overlayPlayEndpoint(item)],
    "watchEndpoint",
    "videoId",
  );
  const videoId = stringValue(watch?.videoId);
  if (!videoId || !isPlayableMusicWatch(watch, subtitleRuns)) return null;
  const album = runsToAlbum(subtitleRuns);
  return {
    type: "track",
    track: {
      id: videoId,
      title,
      artists: resolveArtists(subtitleRuns, {
        id: null,
        name: "Unknown Artist",
      }),
      ...(album ? { album } : {}),
      durationMs: durationFromSubtitle(subtitleRuns),
      cover: cover ?? videoThumbnailCover(videoId),
      ...(explicit ? { explicit: true } : {}),
    },
  };
}
