import { log } from "@/shared/utils/logger";
import { getYoutubeAuthorization } from "../auth/youtubeAuthSession";
import {
  buildPlaybackPing,
  buildWatchtimePing,
  type WatchtimeSegment,
} from "./playbackTracking";
import {
  tvTracking,
  webRemixTracking,
  webSessionTracking,
  type TrackingSource,
} from "./historyTracking";
import { isYoutubeWebConnected } from "./youtubeWebSession";

export type { WatchtimeSegment } from "./playbackTracking";

export interface YoutubeHistorySession {
  videoId: string;
  client: string;
  markPlayed: (durationSec: number) => Promise<void>;
  reportWatchtime: (segment: WatchtimeSegment) => Promise<void>;
}

async function attempt(
  name: string,
  source: () => Promise<TrackingSource | null>,
  signal?: AbortSignal,
): Promise<TrackingSource | null> {
  try {
    return await source();
  } catch (error) {
    if (signal?.aborted) throw error;
    log(
      "yellow",
      "youtube-history",
      `${name} tracking failed: ${String(error)}`,
    );
    return null;
  }
}

export async function openYoutubeHistory(
  videoId: string,
  signal?: AbortSignal,
): Promise<YoutubeHistorySession | null> {
  let source: TrackingSource | null = null;
  if (isYoutubeWebConnected())
    source = await attempt(
      "web session",
      () => webSessionTracking(videoId),
      signal,
    );
  const authorization = source ? null : await getYoutubeAuthorization(signal);
  if (!source && authorization) {
    source =
      (await attempt(
        "WEB_REMIX",
        () => webRemixTracking(videoId, authorization, signal),
        signal,
      )) ?? (await tvTracking(videoId, authorization, signal));
  }
  if (!source) return null;
  const { tracking, client, send } = source;
  return {
    videoId,
    client: source.label,
    markPlayed: (durationSec) =>
      send(buildPlaybackPing(tracking, client, durationSec)),
    reportWatchtime: (segment) =>
      send(buildWatchtimePing(tracking, client, segment)),
  };
}
