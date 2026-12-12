import type { YoutubeHistorySession } from "@/shared/youtube";
import { log } from "@/shared/utils/logger";

export interface ActivePlay {
  videoId: string;
  durationSec: number;
  startedAt: number;
  listenedMs: number;
  lastTickAt: number | null;
  reportedListenedMs: number;
  segmentStartSec: number | null;
  positionSec: number;
  playing: boolean;
  session: Promise<YoutubeHistorySession | null> | null;
  pings: Promise<void>;
}

export function newPlay(
  videoId: string,
  durationSec: number,
  now: number,
): ActivePlay {
  return {
    videoId,
    durationSec,
    startedAt: now,
    listenedMs: 0,
    lastTickAt: null,
    reportedListenedMs: 0,
    segmentStartSec: null,
    positionSec: 0,
    playing: false,
    session: null,
    pings: Promise.resolve(),
  };
}

export function queuePing(
  play: ActivePlay,
  ping: (session: YoutubeHistorySession) => Promise<void>,
): void {
  const session = play.session;
  if (!session) return;
  play.pings = play.pings
    .then(async () => {
      const opened = await session;
      if (opened) await ping(opened);
    })
    .catch((error) => {
      log(
        "yellow",
        "youtube-history",
        `stats ping for ${play.videoId} failed: ${String(error)}`,
      );
    });
}
