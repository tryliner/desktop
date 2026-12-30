import type { TrackAudioVariant } from "../types";
import { asArray, asRecord, type JsonRecord } from "../json";
import { getRuns } from "./text";

const MUSIC_VIDEO_TYPES = new Set([
  "MUSIC_VIDEO_TYPE_OMV",
  "MUSIC_VIDEO_TYPE_UGC",
]);

const OFFICIAL_AUDIO_TYPE = "MUSIC_VIDEO_TYPE_ATV";

export interface AudioTrackCandidate {
  type?: string;
  _type?: string;
  isMusicVideo?: boolean;
  audioVariant?: TrackAudioVariant;
}

export function musicVideoTypeFromEndpoint(value: unknown): string | undefined {
  const record = asRecord(value);
  const watch = asRecord(record?.watchEndpoint) ?? record;
  const videoType = asRecord(
    asRecord(watch?.watchEndpointMusicSupportedConfigs)
      ?.watchEndpointMusicConfig,
  )?.musicVideoType;
  return typeof videoType === "string" ? videoType : undefined;
}

function unwrapTrackRenderer(raw: unknown): JsonRecord | undefined {
  const item = asRecord(raw);
  if (!item) return undefined;
  const wrapper = asRecord(item.playlistPanelVideoWrapperRenderer);
  if (wrapper?.primaryRenderer)
    return unwrapTrackRenderer(wrapper.primaryRenderer);
  return (
    asRecord(item.musicResponsiveListItemRenderer) ??
    asRecord(item.musicCardShelfRenderer) ??
    asRecord(item.playlistPanelVideoRenderer) ??
    item
  );
}

function firstFlexTitleRuns(renderer: JsonRecord): JsonRecord[] {
  const firstColumn = asRecord(asArray(renderer.flexColumns)[0]);
  const text = asRecord(
    asRecord(firstColumn?.musicResponsiveListItemFlexColumnRenderer)?.text,
  );
  return getRuns(text);
}

export function extractMusicVideoType(raw: unknown): string | undefined {
  const renderer = unwrapTrackRenderer(raw);
  if (!renderer) return undefined;
  const overlay = asRecord(
    asRecord(
      asRecord(renderer.overlay ?? renderer.thumbnailOverlay)
        ?.musicItemThumbnailOverlayRenderer,
    )?.content,
  );
  const playButton = asRecord(overlay?.musicPlayButtonRenderer);
  const candidates: unknown[] = [
    ...firstFlexTitleRuns(renderer).map((run) => run.navigationEndpoint),
    ...getRuns(renderer.title).map((run) => run.navigationEndpoint),
    playButton?.playNavigationEndpoint,
    renderer.onTap,
    renderer.navigationEndpoint,
  ];
  for (const button of asArray(renderer.buttons)) {
    const buttonRenderer = asRecord(asRecord(button)?.buttonRenderer);
    candidates.push(
      buttonRenderer?.command,
      buttonRenderer?.navigationEndpoint,
    );
  }
  for (const candidate of candidates) {
    const videoType = musicVideoTypeFromEndpoint(candidate);
    if (videoType) return videoType;
  }
  return undefined;
}

export function isMusicVideoType(
  musicVideoType: string | undefined,
): boolean | undefined {
  if (!musicVideoType) return undefined;
  if (MUSIC_VIDEO_TYPES.has(musicVideoType)) return true;
  if (musicVideoType === OFFICIAL_AUDIO_TYPE) return false;
  return undefined;
}

export function isMusicVideoRenderer(raw: unknown): boolean {
  return isMusicVideoType(extractMusicVideoType(raw)) === true;
}

function isTrackCandidate(item: AudioTrackCandidate): boolean {
  const kind = item.type ?? item._type;
  return kind === undefined || kind === "track";
}

function isVideoTrack(item: AudioTrackCandidate): boolean {
  return item.isMusicVideo === true || item.audioVariant === "music-video";
}

export function preferOfficialAudioTracks<T extends AudioTrackCandidate>(
  items: readonly T[],
): T[] {
  const hasOfficialTrack = items.some(
    (item) => isTrackCandidate(item) && !isVideoTrack(item),
  );
  if (!hasOfficialTrack) return [...items];
  return items.filter((item) => !isTrackCandidate(item) || !isVideoTrack(item));
}
