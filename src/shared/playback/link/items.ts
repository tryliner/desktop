import type { PlaybackEndless, PlaybackItem } from "@/shared/realtime/protocol";
import { waveBatchOf } from "@/shared/api/radioOrigin";
import type { Track } from "@/shared/types";
import {
  isDailyMixContext,
  isWaveContext,
  RADIO_CONTEXT_PREFIX,
  WAVE_CONTEXT_PREFIX,
} from "../engine/radioMode";

const MIX_CONTEXT = "playlist:daily-mix-shared";
const MIN_DURATION_MS = 1_000;
const MAX_COVER_URL = 2_048;

export interface WaveSettings {
  style?: string | null;
  discovery?: string;
  artists?: string[];
  language?: string;
}

export function toItem(track: Track, key: number): PlaybackItem {
  const listed = track.artistList?.filter(({ name }) => name.trim()) ?? [];
  const artists = listed.length
    ? listed.slice(0, 10).map(({ id, name }) => ({
        ...(id ? { id } : {}),
        name: name.trim().slice(0, 200),
      }))
    : [{ name: track.artists.trim().slice(0, 200) || "Liner" }];
  const batchId = waveBatchOf(track.id);
  const shareable =
    track.coverUrl?.startsWith("https://") &&
    track.coverUrl.length <= MAX_COVER_URL;
  return {
    key,
    track: {
      id: track.id,
      title: track.title.trim().slice(0, 300) || track.id,
      artists,
      durationMs:
        track.durationMs >= MIN_DURATION_MS
          ? Math.round(track.durationMs)
          : null,
      ...(shareable ? { coverUrl: track.coverUrl } : {}),
      ...(track.explicit ? { explicit: true } : {}),
    },
    ...(batchId ? { batchId } : {}),
  };
}

export function toTrack({ track }: PlaybackItem): Track {
  const artistList = track.artists.map(({ id, name }) => ({
    id: id ?? "",
    name,
  }));
  return {
    id: track.id,
    title: track.title,
    artists: artistList.map(({ name }) => name).join(", "),
    artistList,
    artistId: artistList.find(({ id }) => id)?.id,
    coverUrl: track.coverUrl ?? "",
    durationMs: track.durationMs ?? 0,
    playCount: 0,
    ...(track.explicit ? { explicit: true } : {}),
  };
}

export function endlessOf(
  context: string | null,
  wave: WaveSettings,
): PlaybackEndless | null {
  if (isWaveContext(context))
    return {
      kind: "wave",
      style: wave.style ?? null,
      discovery: wave.discovery ?? "balanced",
      ...(wave.artists?.length ? { artists: wave.artists } : {}),
      ...(wave.language ? { language: wave.language } : {}),
    };
  if (context?.startsWith(RADIO_CONTEXT_PREFIX))
    return { kind: "station", id: context.slice(RADIO_CONTEXT_PREFIX.length) };
  return isDailyMixContext(context) ? { kind: "mix" } : null;
}

export function contextOf(endless: PlaybackEndless | null): string | null {
  if (!endless) return null;
  if (endless.kind === "station") return `${RADIO_CONTEXT_PREFIX}${endless.id}`;
  return endless.kind === "wave"
    ? `${WAVE_CONTEXT_PREFIX}${crypto.randomUUID()}`
    : MIX_CONTEXT;
}

const WINDOW = 500;
const BEHIND = 50;
const EDGE = 60;

export function windowStart(
  length: number,
  index: number,
  before: number,
): number {
  if (length <= WINDOW) return 0;
  const last = length - WINDOW;
  const start = Math.min(before, last);
  const fits =
    index >= start && (index < start + WINDOW - EDGE || start === last);
  return fits ? start : Math.max(0, Math.min(index - BEHIND, last));
}

export function keysOf(queue: Track[], original: Track[] | null): number[] {
  if (!original) return queue.map((_, index) => index);
  const places = new Map<string, number>();
  original.forEach(({ id }, index) => {
    if (!places.has(id)) places.set(id, index);
  });
  let extra = original.length;
  return queue.map(({ id }) => {
    const place = places.get(id);
    if (place === undefined) return extra++;
    places.delete(id);
    return place;
  });
}

export const WINDOW_SIZE = WINDOW;
