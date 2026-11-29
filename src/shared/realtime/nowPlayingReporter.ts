import { isLocalTrackId } from "@/shared/media/local";
import { RealtimeError } from "./realtimeClient";

/** What the player looks like right now, as far as the listeners' profile cares. */
export interface PlayerSample {
  trackId: string | null;
  status: string;
  positionMs: number;
}

export interface NowPlayingSink {
  update(input: {
    trackId: string;
    positionMs: number;
    playing: boolean;
  }): Promise<unknown>;
  clear(): Promise<unknown>;
}

// track changes in a row (skipping through a queue) become one update
const SETTLE_MS = 400;
// a position this far from where playback should be is a seek
const SEEK_THRESHOLD_MS = 3_000;
const MAX_POSITION_MS = 6 * 60 * 60 * 1000;

interface Sent {
  trackId: string;
  playing: boolean;
  positionMs: number;
  at: number;
}

// the server would not take this track (it does not know it); anything else (offline, no answer,
// a full rate bucket) says nothing about the track, and a reconnect (resend) says it again
function isRefusal(error: unknown): boolean {
  return (
    error instanceof RealtimeError &&
    (error.code === "not_found" || error.code === "bad_request")
  );
}

/**
 * Tells the server which track the listener is on: only its id, on a track change, a pause or
 * resume and a seek, never on a timer. The server looks up what the track is and shows it to
 * whoever has the profile open. Local files and an idle player count as "not playing", and so does
 * a track the server refused (it does not know it): the profile then says nothing plays instead of
 * still showing the track before it.
 */
export class NowPlayingReporter {
  private latest: PlayerSample | null = null;
  private sent: Sent | "cleared" | null = null;
  // the track the server would not take, until the player moves to another one
  private refused: string | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly sink: NowPlayingSink,
    private readonly now: () => number = Date.now,
  ) {}

  /** The player changed (called on every store update, cheap when nothing that matters moved). */
  sample(next: PlayerSample): void {
    this.latest = next;
    if (this.differs(next)) this.schedule();
  }

  /** The socket signed in again: whatever the server held is gone, say it once more. */
  resend(): void {
    this.sent = null;
    if (this.latest) this.schedule();
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private shared(sample: PlayerSample): string | null {
    if (!sample.trackId || isLocalTrackId(sample.trackId)) return null;
    if (sample.trackId === this.refused) return null;
    return sample.status === "idle" ? null : sample.trackId;
  }

  private playing(sample: PlayerSample): boolean {
    return sample.status === "playing" || sample.status === "loading";
  }

  private differs(sample: PlayerSample): boolean {
    const trackId = this.shared(sample);
    const sent = this.sent;
    if (trackId === null) return sent !== "cleared" && sent !== null;
    if (sent === null || sent === "cleared") return true;
    if (sent.trackId !== trackId || sent.playing !== this.playing(sample)) {
      return true;
    }
    const expected = sent.playing
      ? sent.positionMs + (this.now() - sent.at)
      : sent.positionMs;
    return Math.abs(sample.positionMs - expected) > SEEK_THRESHOLD_MS;
  }

  // a pending send is never pushed back: while a track plays the player changes every ~250 ms
  // (timeupdate), which would keep a seek from ever going out; the send takes the latest sample
  private schedule(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, SETTLE_MS);
  }

  private flush(): void {
    const sample = this.latest;
    if (sample?.trackId !== this.refused) this.refused = null;
    if (!sample || !this.differs(sample)) return;
    const trackId = this.shared(sample);
    if (trackId === null) {
      this.sent = "cleared";
      void this.sink.clear().catch(() => {
        // offline: the server drops the state with the socket anyway
      });
      return;
    }
    const playing = this.playing(sample);
    const positionMs = Math.min(
      MAX_POSITION_MS,
      Math.max(0, Math.round(sample.positionMs)),
    );
    const sent: Sent = { trackId, playing, positionMs, at: this.now() };
    this.sent = sent;
    void this.sink
      .update({ trackId, positionMs, playing })
      .catch((error: unknown) => {
        if (!isRefusal(error) || this.sent !== sent) return;
        // refused: the server still holds the track before this one, so clear it; this track is
        // not offered again until the player moves to another
        this.refused = trackId;
        this.schedule();
      });
  }
}
