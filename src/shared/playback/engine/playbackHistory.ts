import {
  api,
  ApiError,
  type PlaybackContext,
  type RecordPlaybackEventRequest,
} from "@/shared/api";
import { radioPlayContext } from "@/shared/api/radioOrigin";
import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import { log } from "@/shared/utils/logger";
import { parsePlaybackContext } from "./playbackContext";

const MAX_EVENT_DURATION_MS = 86_400_000;

const unknownTrackIds = new Set<string>();

export class PlaybackHistoryRecorder {
  private activeTrackId: string | null = null;
  private activeTrack: Track | null = null;
  private playbackSessionId: string = "";
  private listeningSessionId: string = "";
  private lastActivityTime: number = 0;
  private trackDurationMs = 0;
  private playedDurationMs = 0;
  private lastTickTime: number | null = null;
  private completed = false;
  private loopCount = 0;
  private hasSeekBackward = false;
  private context?: PlaybackContext;
  private readonly SESSION_TIMEOUT_MS = 30 * 60 * 1000;

  private getOrCreateListeningSession(): string {
    const now = Date.now();
    if (
      !this.listeningSessionId ||
      now - this.lastActivityTime > this.SESSION_TIMEOUT_MS
    ) {
      this.listeningSessionId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `ls_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    }
    this.lastActivityTime = now;
    return this.listeningSessionId;
  }

  private generatePlaybackSessionId(): string {
    return typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `ps_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  public startTrack(track: Track, contextStr: string | null) {
    this.flushCurrentTrack();

    this.playbackSessionId = this.generatePlaybackSessionId();
    this.activeTrackId = track.id;
    this.activeTrack = track;
    this.trackDurationMs = track.durationMs ?? 0;
    this.playedDurationMs = 0;
    this.lastTickTime = null;
    this.completed = false;
    this.loopCount = 0;
    this.hasSeekBackward = false;
    this.context = radioPlayContext(parsePlaybackContext(contextStr), track.id);
    this.getOrCreateListeningSession();
  }

  public onPlaying() {
    const now = Date.now();
    this.lastTickTime = now;
    this.lastActivityTime = now;
  }

  public onPausedOrStopped() {
    const now = Date.now();
    this.lastActivityTime = now;
    if (this.lastTickTime !== null) {
      const delta = now - this.lastTickTime;
      if (delta > 0 && delta < 10000) {
        this.playedDurationMs += delta;
      }
      this.lastTickTime = null;
    }
  }

  public onTick(isPlaying: boolean) {
    if (!this.activeTrackId) return;

    const now = Date.now();
    this.lastActivityTime = now;

    if (isPlaying) {
      if (this.lastTickTime !== null) {
        const delta = now - this.lastTickTime;
        if (delta > 0 && delta < 5000) {
          this.playedDurationMs += delta;
        }
      }
      this.lastTickTime = now;
    } else {
      this.lastTickTime = null;
    }
  }

  public recordSeekBackward() {
    this.hasSeekBackward = true;
    this.lastActivityTime = Date.now();
  }

  public onTrackCompleted(isRepeatOne: boolean = false) {
    if (!this.activeTrackId) return;
    this.onPausedOrStopped();
    this.completed = true;
    if (isRepeatOne) {
      this.loopCount += 1;
    }
  }

  public flushCurrentTrack(): Promise<void> {
    if (!this.activeTrackId) return Promise.resolve();
    this.onPausedOrStopped();
    let reported: Promise<void> = Promise.resolve();

    const durationMs =
      this.trackDurationMs > 0 ? this.trackDurationMs : this.playedDurationMs;
    const rawRate =
      durationMs > 0
        ? this.playedDurationMs / durationMs
        : this.completed
          ? 1.0
          : 0.0;
    const completionRate = Math.min(1.0, Math.max(0.0, rawRate));
    const isSkipped = !this.completed && this.playedDurationMs < 30000;

    if (
      (this.playedDurationMs >= 3000 || this.completed) &&
      !isLocalTrackId(this.activeTrackId) &&
      !unknownTrackIds.has(this.activeTrackId)
    ) {
      reported = this.sendEvent({
        playbackSessionId: this.playbackSessionId,
        listeningSessionId: this.getOrCreateListeningSession(),
        trackId: this.activeTrackId,
        playedDurationMs: Math.min(
          MAX_EVENT_DURATION_MS,
          Math.round(this.playedDurationMs),
        ),
        trackDurationMs:
          this.trackDurationMs > 0 &&
          this.trackDurationMs <= MAX_EVENT_DURATION_MS
            ? Math.round(this.trackDurationMs)
            : undefined,
        completionRate: Number(completionRate.toFixed(4)),
        completed: this.completed,
        skipped: isSkipped,
        loopCount: Math.min(10_000, this.loopCount),
        hasSeekBackward: this.hasSeekBackward,
        context: this.context,
      });
    }

    this.activeTrackId = null;
    this.activeTrack = null;
    this.playbackSessionId = "";
    this.lastTickTime = null;
    this.playedDurationMs = 0;
    this.completed = false;
    this.loopCount = 0;
    this.hasSeekBackward = false;
    return reported;
  }

  private sendEvent(payload: RecordPlaybackEventRequest): Promise<void> {
    return api.recordPlaybackEvent(payload).then(
      () => undefined,
      (err) => {
        if (err instanceof ApiError && err.code === "TRACK_NOT_FOUND") {
          unknownTrackIds.add(payload.trackId);
        }
        log(
          "yellow",
          "history",
          `playback event report failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      },
    );
  }
}
