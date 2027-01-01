import { usePlayerStore } from "../store/playerStore";
import { isYoutubeSignedIn, toVideoId } from "@/shared/youtube";
import { pitchShifter } from "./pitchShifter";
import type { PlaybackSource } from "./playbackStream";
import { logger } from "@/shared/utils/logger";

export interface PlayerNerdStats {
  trackId: string | null;
  videoId: string | null;
  source: PlaybackSource | "cache" | null;
  clientName: string | null;
  tvAuth: boolean;
  youtubeSignedIn: boolean;
  standIn: boolean;
  fromCache: boolean;
  cacheBytes: number | null;
  mimeType: string | null;
  codec: string | null;
  bitrate: number | null;
  itag: number | null;
  contentLength: number | null;
  requestedAtMs: number | null;
  ttfbMs: number;
  expiresAtMs: number | null;
  recoveryAttempts: number;
  currentTimeSec: number;
  durationSec: number;
  readyState: number;
  networkState: number;
  bufferedStartSec: number;
  bufferedEndSec: number;
  bufferAheadSec: number;
  volume: number;
  playbackRate: number;
  pitchSemitones: number;
  isPitchLinked: boolean;
  isEqEnabled: boolean;
  isReverbEnabled: boolean;
  audioOutputDeviceId: string;
  audioContextState: AudioContextState | "bypass";
  audioContextSampleRate: number | null;
  isBlobUrl: boolean;
}

export interface StreamMeta {
  trackId: string;
  videoId: string | null;
  source: PlaybackSource | "cache";
  clientName: string | null;
  tvAuth: boolean;
  standIn: boolean;
  fromCache: boolean;
  cacheBytes: number | null;
  mimeType: string | null;
  codec: string | null;
  bitrate: number | null;
  itag: number | null;
  contentLength: number | null;
  requestedAtMs: number;
}

export interface NerdStatsInput {
  audio: HTMLAudioElement;
  streamMeta: StreamMeta | null;
  currentTrackId: string | null;
  ttfbMs: number;
  expiresAtMs: number | null;
  recoveryAttempts: number;
  isBlobUrl: boolean;
}

export function readNerdStats(input: NerdStatsInput): PlayerNerdStats {
  const store = usePlayerStore.getState();
  const track = store.currentTrack;
  const meta =
    input.streamMeta && (!track || input.streamMeta.trackId === track.id)
      ? input.streamMeta
      : null;
  const currentTimeSec = Number.isFinite(input.audio.currentTime)
    ? input.audio.currentTime
    : 0;
  const durationSec = Number.isFinite(input.audio.duration)
    ? input.audio.duration
    : (store.durationMs || 0) / 1000;

  let bufferedStartSec = 0;
  let bufferedEndSec = 0;
  let bufferAheadSec = 0;
  try {
    const ranges = input.audio.buffered;
    if (ranges && ranges.length > 0) {
      bufferedStartSec = ranges.start(0);
      bufferedEndSec = ranges.end(ranges.length - 1);
      for (let i = 0; i < ranges.length; i += 1) {
        const start = ranges.start(i);
        const end = ranges.end(i);
        if (currentTimeSec >= start - 0.25 && currentTimeSec <= end + 0.25) {
          bufferAheadSec = Math.max(0, end - currentTimeSec);
          break;
        }
      }
    }
  } catch (error) {
    logger.warn("nerd-stats", "reading buffered ranges failed:", error);
  }

  const ctx = pitchShifter.getContext();

  return {
    trackId: track?.id ?? input.currentTrackId,
    videoId: meta?.videoId ?? (track?.id ? toVideoId(track.id) : null),
    source: meta?.source ?? null,
    clientName: meta?.clientName ?? null,
    tvAuth: meta?.tvAuth ?? false,
    youtubeSignedIn: isYoutubeSignedIn(),
    standIn: meta?.standIn ?? false,
    fromCache: meta?.fromCache ?? false,
    cacheBytes: meta?.cacheBytes ?? null,
    mimeType: meta?.mimeType ?? null,
    codec: meta?.codec ?? null,
    bitrate: meta?.bitrate ?? null,
    itag: meta?.itag ?? null,
    contentLength: meta?.contentLength ?? null,
    requestedAtMs: meta?.requestedAtMs ?? null,
    ttfbMs: input.ttfbMs,
    expiresAtMs: input.expiresAtMs,
    recoveryAttempts: input.recoveryAttempts,
    currentTimeSec,
    durationSec,
    readyState: input.audio.readyState,
    networkState: input.audio.networkState,
    bufferedStartSec,
    bufferedEndSec,
    bufferAheadSec,
    volume: store.volume,
    playbackRate: store.playbackRate,
    pitchSemitones: store.pitchSemitones,
    isPitchLinked: store.isPitchLinked,
    isEqEnabled: store.isEqEnabled,
    isReverbEnabled: store.isReverbEnabled,
    audioOutputDeviceId: store.audioOutputDeviceId,
    audioContextState: ctx ? ctx.state : "bypass",
    audioContextSampleRate: ctx ? ctx.sampleRate : null,
    isBlobUrl: input.isBlobUrl,
  };
}
