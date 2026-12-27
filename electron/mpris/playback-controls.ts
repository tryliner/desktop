import { MprisPlaybackModel } from "./playback-model.js";
import { trackPathFor } from "./metadata.js";
import {
  clampPositionUs,
  loopStatusFromRepeat,
  repeatFromLoopStatus,
  toFiniteNumber,
} from "./validation.js";

export class MprisPlaybackControls extends MprisPlaybackModel {
  public setLoopStatus(value: unknown): void {
    const repeat = repeatFromLoopStatus(value);
    if (!repeat || repeat === this.repeatValue) return;
    this.repeatValue = repeat;
    this.loopStatusValue = loopStatusFromRepeat(repeat);
    this.callbacks.emitChanged({ LoopStatus: this.loopStatusValue });
    this.callbacks.sendAction({ type: "setRepeat", repeat });
  }

  public setShuffle(value: unknown): void {
    if (typeof value !== "boolean" || value === this.shuffleValue) return;
    this.shuffleValue = value;
    this.callbacks.emitChanged({ Shuffle: value });
    this.callbacks.sendAction({ type: "setShuffle", shuffle: value });
  }

  public seekByUs(rawOffsetUs: unknown): void {
    if (!this.trackIdValue) return;
    const offsetUs = toFiniteNumber(rawOffsetUs);
    if (offsetUs === null || Math.trunc(offsetUs) === 0) return;
    const now = this.now();
    const currentUs = Math.trunc(this.getPositionUs(now));
    if (
      offsetUs > 0 &&
      this.durationUsValue > 0 &&
      currentUs + offsetUs > this.durationUsValue
    ) {
      this.callbacks.sendAction({ type: "next" });
      return;
    }
    const nextUs = clampPositionUs(
      Math.trunc(currentUs + offsetUs),
      this.durationUsValue,
    );
    if (nextUs === currentUs) return;
    this.applyMprisSeek(nextUs, now);
  }

  public setPositionUs(trackId: unknown, rawPositionUs: unknown): void {
    if (!this.trackIdValue || typeof trackId !== "string") return;
    if (trackId !== trackPathFor(this.trackIdValue)) return;
    const positionUs = toFiniteNumber(rawPositionUs);
    if (positionUs === null) return;
    if (positionUs < 0 || positionUs > this.durationUsValue) return;
    const now = this.now();
    const currentUs = Math.trunc(this.getPositionUs(now));
    const nextUs = Math.trunc(positionUs);
    if (nextUs === currentUs) return;
    this.applyMprisSeek(nextUs, now);
  }

  private applyMprisSeek(positionUs: number, now: number): void {
    const trackId = this.trackIdValue;
    if (!trackId) return;
    this.positionUsValue = positionUs;
    this.positionAtMs = now;
    this.callbacks.emitSeeked(positionUs);
    this.callbacks.sendAction({
      type: "seek",
      positionMs: Math.round(positionUs / 1000),
      trackId,
    });
  }
}
