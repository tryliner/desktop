import {
  isMusicVideoType,
  isYoutubeSignedIn,
  prefersAccountPlayback,
  resolveDirectAudioStream,
  openTvAudioStream,
  resolveTvAudioStream,
  toVideoId,
} from "@/shared/youtube";
import { prefersOfficialAudio } from "@/shared/config/audioPrefsStore";
import {
  resolveSoundCloudStream,
  toSoundCloudTrackId,
} from "@/shared/media/soundcloud";
import { resolveLinerStream } from "@/shared/media/liner/linerPlayback";
import { isLocalTrackId, localTrackAudioUrl } from "@/shared/media/local";
import { savedAudioUrl, savedTrackRecord } from "@/shared/media/saved";
import { isAbortError } from "@/shared/utils/abort";
import { log } from "@/shared/utils/logger";
import { rememberStreamOrigin } from "./nowPlayingLog";
import {
  fromInnertubeStream,
  fromLinerStream,
  fromSoundCloudStream,
  fromTvProgressiveStream,
  fromTvStream,
  type PlayableTrack,
  type PlaybackStream,
} from "./playbackStream";
import { findYoutubeStandIn } from "./youtubeStandIn";
import { findExactSongVersion } from "./exactSongVersion";
import {
  findOfficialAudioVersion,
  getCachedOfficialAudioVersion,
  hasMusicVideoTitleTag,
} from "./officialAudioResolver";
import { appAllowsAccountPlayback } from "./accountPlayback";

export interface ResolveStreamOptions {
  progressive?: boolean;
}

export type {
  BufferedPlaybackStream,
  PlayableTrack,
  PlaybackStream,
  UrlPlaybackStream,
} from "./playbackStream";

async function resolveTvAudio(
  videoId: string,
  progressive: boolean,
  signal?: AbortSignal,
): Promise<PlaybackStream> {
  if (progressive)
    return fromTvProgressiveStream(
      await openTvAudioStream(videoId, { signal }),
    );
  return fromTvStream(await resolveTvAudioStream(videoId, { signal }));
}

async function resolveYoutubeAudio(
  videoId: string,
  progressive: boolean,
  signal?: AbortSignal,
): Promise<PlaybackStream> {
  let accountFailure: string | null = null;
  if (
    isYoutubeSignedIn() &&
    prefersAccountPlayback() &&
    (await appAllowsAccountPlayback())
  ) {
    try {
      const stream = await resolveTvAudio(videoId, progressive, signal);
      stream.resolvedVideoId = videoId;
      log("cyan", "playback", `resolved youtube tv audio for ${videoId}`);
      return stream;
    } catch (error) {
      if (isAbortError(error, signal)) throw error;
      accountFailure = error instanceof Error ? error.message : String(error);
      log("yellow", "playback", `youtube tv playback failed: ${String(error)}`);
    }
  }
  try {
    const stream = fromInnertubeStream(
      await resolveDirectAudioStream(videoId, { signal }),
    );
    stream.resolvedVideoId = videoId;
    return stream;
  } catch (error) {
    if (accountFailure && error instanceof Error)
      error.message = `${error.message} Signed-in TV: ${accountFailure}`;
    throw error;
  }
}

async function resolveYoutubeStandIn(
  track: PlayableTrack,
  progressive: boolean,
  signal?: AbortSignal,
): Promise<PlaybackStream> {
  const videoId = await findYoutubeStandIn(track, signal);
  if (!videoId) throw new Error("No matching YouTube track found");
  log(
    "cyan",
    "playback",
    `resolved youtube stand-in ${videoId} for "${track.title}"`,
  );
  const stream = await resolveYoutubeAudio(videoId, progressive, signal);
  stream.standIn = true;
  return stream;
}

async function resolveSoundCloud(
  track: PlayableTrack,
  progressive: boolean,
  signal?: AbortSignal,
): Promise<PlaybackStream> {
  try {
    return fromSoundCloudStream(
      await resolveSoundCloudStream(track.id, { signal }),
    );
  } catch (soundCloudError) {
    if (isAbortError(soundCloudError, signal)) throw soundCloudError;
    log(
      "yellow",
      "playback",
      `soundcloud resolution failed, searching youtube: ${String(soundCloudError)}`,
    );
    try {
      return await resolveYoutubeStandIn(track, progressive, signal);
    } catch (standInError) {
      if (isAbortError(standInError, signal)) throw standInError;
      throw soundCloudError;
    }
  }
}

async function resolveYoutubeAudioOrLiner(
  track: PlayableTrack,
  videoId: string,
  progressive: boolean,
  signal?: AbortSignal,
): Promise<PlaybackStream> {
  const liner = await resolveLinerStream(videoId, signal);
  if (liner) {
    log("cyan", "playback", `resolved liner audio (r2) for "${track.title}"`);
    const stream = fromLinerStream(liner, track);
    stream.resolvedVideoId = videoId;
    return stream;
  }
  return resolveYoutubeAudio(videoId, progressive, signal);
}

async function resolveYoutubeTrack(
  track: PlayableTrack,
  rowVideoId: string,
  progressive: boolean,
  signal?: AbortSignal,
): Promise<PlaybackStream> {
  const preferOfficial = prefersOfficialAudio();
  const isKnownMusicVideo =
    track.isMusicVideo === true ||
    track.audioVariant === "music-video" ||
    (track.isMusicVideo === undefined && hasMusicVideoTitleTag(track.title));

  let songId: string | null = null;
  let fromOfficialLookup = false;

  if (preferOfficial && isKnownMusicVideo) {
    songId = await findOfficialAudioVersion(track, rowVideoId, signal);
    fromOfficialLookup = Boolean(songId);
    if (songId) {
      log(
        "cyan",
        "playback",
        `track ${rowVideoId} is a music video, playing official audio ${songId}`,
      );
    }
  } else {
    if (preferOfficial && track.isMusicVideo !== false) {
      songId = getCachedOfficialAudioVersion(rowVideoId) ?? null;
      fromOfficialLookup = Boolean(songId);
    }
    if (!songId && track.audioVariant) {
      songId = await findExactSongVersion(track, rowVideoId, signal);
      if (songId) {
        log(
          "cyan",
          "playback",
          `album row ${rowVideoId} is a ${track.audioVariant}, playing the song ${songId}`,
        );
      }
    }
  }

  const videoId = songId ?? rowVideoId;
  let stream: PlaybackStream;
  try {
    stream = await resolveYoutubeAudioOrLiner(
      track,
      videoId,
      progressive,
      signal,
    );
  } catch (error) {
    if (isAbortError(error, signal) || !fromOfficialLookup || !songId) {
      throw error;
    }
    log(
      "yellow",
      "playback",
      `official audio ${songId} failed to resolve, falling back to ${rowVideoId}: ${String(error)}`,
    );
    return resolveYoutubeAudioOrLiner(track, rowVideoId, progressive, signal);
  }

  if (
    preferOfficial &&
    !songId &&
    track.isMusicVideo !== false &&
    isMusicVideoType(stream.musicVideoType) === true
  ) {
    const officialId = await findOfficialAudioVersion(
      track,
      rowVideoId,
      signal,
    );
    if (officialId) {
      log(
        "cyan",
        "playback",
        `videoDetails marked ${rowVideoId} as ${stream.musicVideoType}, switching to official audio ${officialId}`,
      );
      try {
        const replacement = await resolveYoutubeAudioOrLiner(
          track,
          officialId,
          progressive,
          signal,
        );
        stream.release?.();
        return replacement;
      } catch (error) {
        if (isAbortError(error, signal)) throw error;
        log(
          "yellow",
          "playback",
          `official audio ${officialId} failed to resolve, falling back to ${rowVideoId}: ${String(error)}`,
        );
      }
    }
  }

  return stream;
}

export async function resolvePlaybackStream(
  track: PlayableTrack,
  signal?: AbortSignal,
  options: ResolveStreamOptions = {},
): Promise<PlaybackStream> {
  const stream = await resolveStream(track, signal, options);
  rememberStreamOrigin(track.id, stream);
  return stream;
}

async function resolveStream(
  track: PlayableTrack,
  signal?: AbortSignal,
  options: ResolveStreamOptions = {},
): Promise<PlaybackStream> {
  const progressive = options.progressive ?? false;
  if (isLocalTrackId(track.id))
    return {
      url: localTrackAudioUrl(track.id),
      source: "local",
      expiresAtMs: null,
      mimeType: "",
      codec: "local",
      bitrate: 0,
    };
  const saved = savedTrackRecord(track.id);
  if (saved)
    return {
      url: savedAudioUrl(saved),
      expiresAtMs: null,
      mimeType: saved.mimeType,
      codec: "local",
      bitrate: 0,
    };
  const resolve = (bounded: AbortSignal | undefined) => {
    if (toSoundCloudTrackId(track.id))
      return resolveSoundCloud(track, progressive, bounded);
    const videoId = toVideoId(track.id);
    if (videoId)
      return resolveYoutubeTrack(track, videoId, progressive, bounded);
    return resolveYoutubeStandIn(track, progressive, bounded);
  };
  return progressive ? withResolveTimeout(signal, resolve) : resolve(signal);
}

export const RESOLVE_TIMEOUT_MS = 25_000;
export const RESOLVE_TIMEOUT_MESSAGE =
  "Timed out looking for a playable stream";

export async function withResolveTimeout<T>(
  signal: AbortSignal | undefined,
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs = RESOLVE_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timedOut = new Error(RESOLVE_TIMEOUT_MESSAGE);
  const forward = () => controller.abort(signal?.reason);
  if (signal?.aborted) forward();
  else signal?.addEventListener("abort", forward, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort(timedOut);
      reject(timedOut);
    }, timeoutMs);
  });
  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}
