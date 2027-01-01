import { toClientTrack, type WrappedReport } from "@/shared/api";
import type { Track as ContractTrack } from "@/shared/contracts";
import {
  fetchTrackAudio,
  findLyrics,
} from "@/shared/library/saved/engine/savedTrackFetcher";
import { parseRawLyrics } from "@/shared/lyrics/engine/lyricsParser";
import type { Track } from "@/shared/types";

const LYRICS_MS = 6_000;
const AUDIO_MS = 60_000;

function collect(value: unknown, into: Map<string, Track>) {
  if (!value || typeof value !== "object") return;
  const candidate = value as Partial<ContractTrack>;
  if (candidate.id && candidate.title && candidate.artists)
    into.set(candidate.id, toClientTrack(candidate as ContractTrack));
  Object.values(value).forEach((child) => collect(child, into));
}

async function lyricLines(track: Track) {
  const found = await findLyrics(track).catch(() => null);
  const content = found?.candidate?.lyrics.content;
  if (!content) return [];
  return parseRawLyrics(
    content,
    found.candidate?.lyrics.format,
    track.durationMs,
  ).syncedLines.map((line) => ({
    start: line.timeMs / 1000,
    end: (line.timeMs + (line.durationMs ?? 0)) / 1000,
    text: line.text,
  }));
}

const within = <T>(ms: number, value: Promise<T>, fallback: T) =>
  Promise.race([
    value,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);

export function createWrappedTrackLoader(report: WrappedReport) {
  const tracks = new Map<string, Track>();
  collect(report, tracks);
  return async (trackId: string) => {
    const track = tracks.get(trackId);
    if (!track) throw new Error("unknown track");
    const lines = within(LYRICS_MS, lyricLines(track), []);
    const { audio } = await fetchTrackAudio(
      track,
      AbortSignal.timeout(AUDIO_MS),
    );
    return { bytes: audio.slice().buffer, lines: await lines };
  };
}
