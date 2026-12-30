import type { Track, TrackArtist, TrackDetails } from "../types";
import { asArray, asRecord, type JsonRecord } from "../json";
import { getRuns, getText, runsToAlbum, runsToArtists } from "./text";
import { isPlayCountText, playsFromRuns } from "./plays";
import { coverFromThumbnail } from "./thumbnail";
import { hasExplicitBadge, parseDurationMs } from "./track";
import { extractMusicVideoType, isMusicVideoType } from "./musicVideo";

function panelRenderer(raw: unknown): JsonRecord | undefined {
  return asRecord(asRecord(raw)?.playlistPanelVideoRenderer);
}

function bylineOf(renderer: JsonRecord): JsonRecord | undefined {
  return (
    asRecord(renderer.longBylineText) ??
    asRecord(renderer.shortBylineText) ??
    asRecord(renderer.bylineText)
  );
}

export function getQueueItems(response: unknown): unknown[] {
  const contents = asRecord(asRecord(response)?.contents);
  const singleColumn = asRecord(
    contents?.singleColumnMusicWatchNextResultsRenderer,
  );
  const watchNext = asRecord(
    asRecord(singleColumn?.tabbedRenderer)?.watchNextTabbedResultsRenderer,
  );
  for (const tab of asArray(watchNext?.tabs)) {
    const queue = asRecord(
      asRecord(asRecord(asRecord(tab)?.tabRenderer)?.content)
        ?.musicQueueRenderer,
    );
    const panel = asArray(
      asRecord(asRecord(queue?.content)?.playlistPanelRenderer)?.contents,
    );
    if (panel.length > 0) return panel;
  }
  const direct = asArray(
    asRecord(singleColumn?.playlistPanelRenderer)?.contents,
  );
  if (direct.length > 0) return direct;
  const twoColumn = asRecord(contents?.twoColumnWatchNextResults);
  return asArray(asRecord(asRecord(twoColumn?.playlist)?.playlist)?.contents);
}

/**
 * The rows of a `music/get_queue` answer, one per asked video id. A song that also has a video
 * comes wrapped: its `primaryRenderer` is the song itself.
 */
export function getQueueDataItems(response: unknown): unknown[] {
  return asArray(asRecord(response)?.queueDatas).flatMap((data) => {
    const content = asRecord(asRecord(data)?.content);
    const wrapped = asRecord(
      asRecord(content?.playlistPanelVideoWrapperRenderer)?.primaryRenderer,
    );
    const item = wrapped ?? content;
    return item ? [item] : [];
  });
}

export function getTrackItem(
  response: unknown,
  videoId: string,
): unknown | undefined {
  const items = getQueueItems(response);
  return (
    items.find((item) => panelRenderer(item)?.selected === true) ??
    items.find((item) => panelRenderer(item)?.videoId === videoId)
  );
}

function plainArtist(
  runs: JsonRecord[],
  byline: JsonRecord | undefined,
): TrackArtist {
  const run = runs.find((candidate) => {
    const text =
      typeof candidate.text === "string" ? candidate.text.trim() : "";
    return (
      Boolean(text) &&
      text !== "•" &&
      !/^\d{4}$/.test(text) &&
      !isPlayCountText(text)
    );
  });
  if (typeof run?.text === "string") return { id: null, name: run.text.trim() };
  return { id: null, name: getText(byline) ?? "Unknown Artist" };
}

// the byline of a video row carries its views: "The Weeknd • 1B views • 2020"
function playsOf(runs: JsonRecord[]): { plays?: number } {
  const plays = playsFromRuns(runs);
  return plays !== undefined ? { plays } : {};
}

export function mapInnertubeRadioTrack(raw: unknown): Track | null {
  const renderer = panelRenderer(raw) ?? asRecord(raw);
  if (!renderer) return null;
  const id = renderer.videoId;
  const title = getText(renderer.title);
  if (typeof id !== "string" || !title) return null;

  const byline = bylineOf(renderer);
  const runs = getRuns(byline);
  let artists: TrackArtist[] = runsToArtists(runs);
  if (artists.length === 0) {
    const bylineText = getText(byline);
    artists = [
      {
        id: null,
        name: bylineText
          ? bylineText.split("•")[0]?.trim() || bylineText
          : "Unknown Artist",
      },
    ];
  }
  const durationText =
    getText(renderer.lengthText) ?? getText(renderer.duration) ?? "";
  const isMusicVideo = isMusicVideoType(extractMusicVideoType(renderer));

  return {
    id,
    title,
    artists,
    album: runsToAlbum(runs),
    durationMs: parseDurationMs(durationText) ?? 0,
    cover: coverFromThumbnail(renderer.thumbnail),
    explicit: hasExplicitBadge(renderer),
    ...(isMusicVideo !== undefined ? { isMusicVideo } : {}),
    ...playsOf(runs),
  };
}

export function mapInnertubeTrackDetails(raw: unknown): TrackDetails | null {
  const renderer = panelRenderer(raw);
  if (!renderer) return null;
  const id = renderer.videoId;
  const title = getText(renderer.title);
  if (typeof id !== "string" || !title) return null;

  const byline = bylineOf(renderer);
  const runs = getRuns(byline);
  const artists = runsToArtists(
    runs,
    (type) => type === "MUSIC_PAGE_TYPE_ARTIST",
  );
  const channels = runsToArtists(
    runs,
    (type) => type === "MUSIC_PAGE_TYPE_USER_CHANNEL",
  );
  const credited =
    artists.length > 0
      ? artists
      : channels.length > 0
        ? channels
        : [plainArtist(runs, byline)];
  const releaseDate = runs
    .map((run) => run.text)
    .find(
      (text): text is string =>
        typeof text === "string" && /^\d{4}$/.test(text),
    );
  const isMusicVideo = isMusicVideoType(extractMusicVideoType(renderer));

  return {
    id,
    title,
    artists: credited,
    album: runsToAlbum(runs),
    durationMs: parseDurationMs(getText(renderer.lengthText) ?? "") ?? 0,
    cover: coverFromThumbnail(renderer.thumbnail),
    releaseDate,
    explicit: hasExplicitBadge(renderer),
    ...(isMusicVideo !== undefined ? { isMusicVideo } : {}),
    ...playsOf(runs),
  };
}
