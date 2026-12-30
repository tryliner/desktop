import type { MprisRepeatMode } from "../../src/features/mpris";
import { SEEK_THRESHOLD_US } from "./constants.js";
import {
  buildMetadata,
  metadataFingerprint,
  toDbusMetadata,
  type Metadata,
} from "./metadata.js";
import type { ParsedState } from "./parsing.js";
import type { CanFlags, MprisPlaybackCallbacks } from "./playback-types.js";
import type { MprisDbusVariant } from "./types.js";
import {
  clampPositionUs,
  loopStatusFromRepeat,
  mapPlaybackStatus,
} from "./validation.js";

export class MprisPlaybackModel {
  protected readonly now: () => number;
  protected readonly callbacks: MprisPlaybackCallbacks;
  protected playbackStatusValue: "Playing" | "Paused" | "Stopped" = "Stopped";
  protected advancing = false;
  protected positionUsValue = 0;
  protected positionAtMs = 0;
  protected durationUsValue = 0;
  protected trackIdValue: string | null = null;
  protected shuffleValue = false;
  protected repeatValue: MprisRepeatMode = "off";
  protected loopStatusValue = "None";
  protected rateValue = 1;
  private metadata: Metadata = buildMetadata(null, 0);
  private metadataFingerprint = metadataFingerprint(this.metadata);

  constructor(now: () => number, callbacks: MprisPlaybackCallbacks) {
    this.now = now;
    this.callbacks = callbacks;
  }

  public get playbackStatus(): string {
    return this.playbackStatusValue;
  }

  public get loopStatus(): string {
    return this.loopStatusValue;
  }

  public get rate(): number {
    return this.rateValue;
  }

  public get shuffle(): boolean {
    return this.shuffleValue;
  }

  public get repeat(): MprisRepeatMode {
    return this.repeatValue;
  }

  public getPositionUs(now = this.now()): number {
    let position = this.positionUsValue;
    if (this.advancing) {
      const elapsedMs = Math.max(0, now - this.positionAtMs);
      position += elapsedMs * this.rateValue * 1000;
    }
    position = Math.max(0, position);
    if (this.durationUsValue > 0) {
      position = Math.min(this.durationUsValue, position);
    }
    return position;
  }

  public canFlags(): CanFlags {
    const hasTrack = this.trackIdValue !== null;
    return {
      CanGoNext: hasTrack,
      CanGoPrevious: hasTrack,
      CanPlay: hasTrack,
      CanPause: hasTrack,
      CanSeek: hasTrack && this.durationUsValue > 0,
    };
  }

  public dbusMetadata(): Record<string, MprisDbusVariant> {
    return toDbusMetadata(this.metadata, this.callbacks.getDbusModule());
  }

  public apply(parsed: ParsedState): void {
    const now = this.now();
    const oldPositionUs = Math.trunc(this.getPositionUs(now));
    const oldTrackId = this.trackIdValue;
    const nextTrackId = parsed.track?.id ?? null;
    const trackChanged = nextTrackId !== oldTrackId;
    const nextDurationMs =
      parsed.durationMs > 0
        ? parsed.durationMs
        : (parsed.track?.durationMs ?? 0);
    const nextDurationUs = Math.max(0, Math.round(nextDurationMs * 1000));
    const nextPositionUs = clampPositionUs(
      Math.round(parsed.positionMs * 1000),
      nextDurationUs,
    );
    const nextMetadata = buildMetadata(parsed.track, nextDurationUs);
    const nextFingerprint = metadataFingerprint(nextMetadata);
    const metadataChanged =
      trackChanged || nextFingerprint !== this.metadataFingerprint;
    const seekedPositionUs =
      trackChanged ||
      parsed.explicitSeek ||
      Math.abs(nextPositionUs - oldPositionUs) > SEEK_THRESHOLD_US
        ? nextPositionUs
        : null;
    const nextStatus = mapPlaybackStatus(parsed.status);
    const nextRate = parsed.playbackRate ?? this.rateValue;
    const nextShuffle = parsed.shuffle ?? this.shuffleValue;
    const nextRepeat = parsed.repeat ?? this.repeatValue;
    const nextLoopStatus = loopStatusFromRepeat(nextRepeat);
    const oldFlags = this.canFlags();
    const changed: Record<string, unknown> = {};
    if (nextStatus !== this.playbackStatusValue) {
      changed.PlaybackStatus = nextStatus;
    }
    if (nextShuffle !== this.shuffleValue) changed.Shuffle = nextShuffle;
    if (nextLoopStatus !== this.loopStatusValue) {
      changed.LoopStatus = nextLoopStatus;
    }
    if (nextRate !== this.rateValue) changed.Rate = nextRate;
    this.playbackStatusValue = nextStatus;
    this.advancing = parsed.status === "playing";
    this.positionUsValue = nextPositionUs;
    this.positionAtMs = now;
    this.durationUsValue = nextDurationUs;
    this.trackIdValue = nextTrackId;
    this.metadata = nextMetadata;
    this.metadataFingerprint = nextFingerprint;
    this.rateValue = nextRate;
    this.shuffleValue = nextShuffle;
    this.repeatValue = nextRepeat;
    this.loopStatusValue = nextLoopStatus;
    const newFlags = this.canFlags();
    for (const key of Object.keys(newFlags) as (keyof CanFlags)[]) {
      if (newFlags[key] !== oldFlags[key]) changed[key] = newFlags[key];
    }
    if (metadataChanged) changed.Metadata = this.dbusMetadata();
    this.callbacks.emitChanged(changed);
    if (seekedPositionUs !== null) {
      this.callbacks.emitSeeked(seekedPositionUs);
    }
  }
}
