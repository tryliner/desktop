import { usePlayerStore } from "../store/playerStore";
import { log, logger } from "@/shared/utils/logger";
import { showToast } from "@/shared/ui";
import { createTranslatorSync, getStoredLocale } from "@/languages";
import { STREAMS_REFUSED_MESSAGE } from "@/shared/youtube";

const MAX_CONSECUTIVE_AUTO_SKIPS = 3;

export interface PlaybackFailureHost {
  stopPlayback(): void;
  skipNext(): void;
  noteYoutubeTrouble(kind: "refused" | "failed"): void;
  streamingIssue(): string | null;
  openConnectionHelp(): void;
}

export class PlaybackFailures {
  private consecutiveFailures = 0;

  constructor(private readonly host: PlaybackFailureHost) {}

  reset(): void {
    this.consecutiveFailures = 0;
  }

  private stopAndIdle(): void {
    this.consecutiveFailures = 0;
    this.host.stopPlayback();
    const store = usePlayerStore.getState();
    store.setStatus("idle");
    store.setPosition(0);
    store.setDuration(0);
    store.setCurrentTrack(null, -1);
  }

  handle(info: { trackId: string; message: string }): void {
    const store = usePlayerStore.getState();
    if (!store.currentTrack || store.currentTrack.id !== info.trackId) return;

    const track = store.currentTrack;
    const translate = createTranslatorSync(getStoredLocale());
    const refused = info.message.startsWith(STREAMS_REFUSED_MESSAGE);
    this.host.noteYoutubeTrouble(refused ? "refused" : "failed");

    const activeIssue = this.host.streamingIssue();
    const streamingBlocked =
      activeIssue === "isp_blocked_all" ||
      activeIssue === "youtube_blocked" ||
      activeIssue === "youtube_refused" ||
      activeIssue === "offline";

    if (streamingBlocked) {
      log(
        "yellow",
        "playback",
        `"${track.title}" failed while ${activeIssue} — stopping instead of auto-skipping`,
      );
      showToast(
        translate("connectivity.playback_blocked_toast_title"),
        "info",
        {
          id: "playback-blocked",
          description: translate("connectivity.playback_blocked_toast_desc"),
          action: {
            label: translate("connectivity.degraded_toast_action"),
            onClick: () => this.host.openConnectionHelp(),
          },
        },
      );
      this.stopAndIdle();
      return;
    }
    const refusedToast = {
      description: translate("player.youtube_refused_description"),
    };
    this.consecutiveFailures += 1;

    if (this.consecutiveFailures > MAX_CONSECUTIVE_AUTO_SKIPS) {
      log(
        "red",
        "playback",
        `${this.consecutiveFailures} consecutive tracks failed to play — stopping instead of skipping further`,
      );
      if (refused)
        showToast(
          translate("player.youtube_refused_title"),
          "error",
          refusedToast,
        );
      else
        showToast(
          translate("player.playback_stopped_too_many_errors"),
          "error",
        );
      this.stopAndIdle();
      return;
    }

    logger.error("PlaybackError", "", info.trackId, info.message);
    log(
      "yellow",
      "playback",
      `"${track.title}" failed (${info.message}) — skipping to next`,
    );
    if (refused)
      showToast(
        translate("player.youtube_refused_title"),
        "error",
        refusedToast,
      );
    else
      showToast(translate("player.track_unavailable_title"), "error", {
        description: track.artists
          ? `${track.title} — ${track.artists}`
          : track.title,
      });
    this.host.skipNext();
  }
}
