import type { Track } from "@/shared/types";
import {
  isYoutubeSignedIn,
  isYoutubeWebConnected,
  openYoutubeHistory,
  prefersHistoryReporting,
  toVideoId,
  type WatchtimeSegment,
} from "@/shared/youtube";
import { isLocalTrackId } from "@/shared/media/local";
import { log } from "@/shared/utils/logger";
import { newPlay, queuePing, type ActivePlay } from "./youtubeHistoryPlay";

const PLAYED_AFTER_MS = 3000;
const WATCHTIME_EVERY_MS = 30_000;
const MAX_TICK_MS = 5000;
const SEEK_TOLERANCE_SEC = 3;

export interface YoutubeHistoryReporterDeps {
  open?: typeof openYoutubeHistory;
  now?: () => number;
  enabled?: () => boolean;
}

function historyEnabled(): boolean {
  return (
    prefersHistoryReporting() &&
    (isYoutubeSignedIn() || isYoutubeWebConnected())
  );
}

export class YoutubeHistoryReporter {
  private active: ActivePlay | null = null;
  private readonly open: typeof openYoutubeHistory;
  private readonly now: () => number;
  private readonly enabled: () => boolean;

  constructor(deps: YoutubeHistoryReporterDeps = {}) {
    this.open = deps.open ?? openYoutubeHistory;
    this.now = deps.now ?? Date.now;
    this.enabled = deps.enabled ?? historyEnabled;
  }

  public startTrack(track: Track | null): void {
    this.flush();
    if (!track || isLocalTrackId(track.id) || !this.enabled()) return;
    const videoId = toVideoId(track.id);
    if (!videoId) return;
    this.active = newPlay(videoId, (track.durationMs ?? 0) / 1000, this.now());
  }

  public update(isPlaying: boolean, positionMs: number): void {
    const play = this.active;
    if (!play) return;
    const positionSec = positionMs / 1000;
    if (!isPlaying) {
      if (play.playing) {
        this.addListened(play);
        this.closeSegment(play, "paused", false);
        play.segmentStartSec = null;
      }
      play.lastTickAt = null;
      play.playing = false;
      return;
    }

    this.addListened(play);
    play.lastTickAt = this.now();
    play.playing = true;
    if (play.segmentStartSec === null) {
      play.segmentStartSec = positionSec;
    } else if (Math.abs(positionSec - play.positionSec) > SEEK_TOLERANCE_SEC) {
      this.closeSegment(play, "playing", false);
      play.segmentStartSec = positionSec;
    }
    play.positionSec = positionSec;

    if (!play.session && play.listenedMs >= PLAYED_AFTER_MS)
      this.markPlayed(play);
    if (
      play.session &&
      play.listenedMs - play.reportedListenedMs >= WATCHTIME_EVERY_MS
    ) {
      this.closeSegment(play, "playing", false);
      play.segmentStartSec = positionSec;
    }
  }

  public flush(): void {
    const play = this.active;
    this.active = null;
    if (!play) return;
    if (play.playing) this.addListened(play);
    this.closeSegment(play, play.playing ? "playing" : "paused", true);
  }

  private addListened(play: ActivePlay): void {
    if (play.lastTickAt === null) return;
    const delta = this.now() - play.lastTickAt;
    if (delta > 0 && delta < MAX_TICK_MS) play.listenedMs += delta;
    play.lastTickAt = this.now();
  }

  private markPlayed(play: ActivePlay): void {
    play.session = this.open(play.videoId).catch((error) => {
      log(
        "yellow",
        "youtube-history",
        `could not open history for ${play.videoId}: ${String(error)}`,
      );
      return null;
    });
    queuePing(play, (session) => {
      log(
        "cyan",
        "youtube-history",
        `adding ${play.videoId} to youtube history (${session.client})`,
      );
      return session.markPlayed(play.durationSec);
    });
  }

  private closeSegment(
    play: ActivePlay,
    state: WatchtimeSegment["state"],
    final: boolean,
  ): void {
    if (!play.session) return;
    const startSec = play.segmentStartSec ?? play.positionSec;
    if (play.positionSec <= startSec && !final) return;
    play.reportedListenedMs = play.listenedMs;
    const segment: WatchtimeSegment = {
      startSec,
      endSec: Math.max(startSec, play.positionSec),
      positionSec: play.positionSec,
      durationSec: play.durationSec,
      elapsedSec: (this.now() - play.startedAt) / 1000,
      state,
      final,
    };
    queuePing(play, (session) => session.reportWatchtime(segment));
  }
}
