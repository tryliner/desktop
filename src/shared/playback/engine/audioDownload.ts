import { log, logger } from "@/shared/utils/logger";
import { linerDb, audioCache } from "@/shared/storage";
import { isStandaloneAudioFile } from "@/shared/storage/audioFormat";
import type { Track } from "@/shared/types";
import { markLinerStreamFailed } from "@/shared/media/liner/linerPlayback";
import { isLocalTrackId } from "@/shared/media/local";
import { isSavedTrack } from "@/shared/media/saved";
import { downloadAudioBytes } from "@/shared/youtube";
import type { PlaybackStream } from "./playbackStream";

export async function downloadAudioBlob(
  stream: PlaybackStream,
  signal: AbortSignal,
): Promise<Blob | null> {
  if (stream.blob) return stream.blob;
  if (stream.completed) return stream.completed;
  const startedAt = performance.now();
  let bytes: Uint8Array<ArrayBuffer> | null;
  try {
    bytes = await downloadAudioBytes(stream.url, {
      contentLength: stream.contentLength,
      signal,
    });
  } catch (error) {
    if (stream.fromLiner && !signal.aborted)
      markLinerStreamFailed(`download: ${String(error)}`);
    throw error;
  }
  if (!bytes || signal.aborted) return null;
  const mimeType = stream.mimeType || "audio/webm";
  if (!mimeType.startsWith("audio/") && !mimeType.startsWith("video/"))
    return null;
  if (!isStandaloneAudioFile(bytes.subarray(0, 16))) {
    log(
      "yellow",
      "download",
      `not caching: stream is not a standalone audio file`,
    );
    return null;
  }
  log(
    "cyan",
    "download",
    `${Math.round(bytes.byteLength / 1024)} KB in ${Math.round(performance.now() - startedAt)}ms (${stream.contentLength ? "chunked" : "single request"})`,
  );
  return new Blob([bytes], { type: mimeType });
}

export function cacheAudioInBackground(
  track: Track,
  stream: PlaybackStream,
  signal: AbortSignal,
) {
  if (isLocalTrackId(track.id) || isSavedTrack(track.id)) return;
  if (track.durationMs && track.durationMs > 20 * 60 * 1000) return;
  const generation = audioCache.currentGeneration();
  void (async () => {
    try {
      const blob = await downloadAudioBlob(stream, signal);
      if (!blob || signal.aborted) return;
      if (generation !== audioCache.currentGeneration()) return;
      await linerDb.putTrack(track);
      if (
        !(await audioCache.saveAudioBlob(track.id, blob, blob.type, generation))
      )
        return;
      log(
        "green",
        "playback",
        `background cached: ${track.title} (${Math.round(blob.size / 1024)} KB)`,
      );
    } catch (error) {
      logger.warn("audio-download", "background cache failed:", error);
    }
  })();
}
