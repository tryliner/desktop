import { describe, expect, it } from "vitest";
import {
  clampCrossfadeSeconds,
  fadeOutGain,
  shouldStartCrossfade,
} from "./crossfade";

const base = {
  seconds: 6,
  positionMs: 175_000,
  durationMs: 180_000,
  playing: true,
  repeatOne: false,
  hasNext: true,
  started: false,
};

describe("shouldStartCrossfade", () => {
  it("starts inside the last seconds of the track", () => {
    expect(shouldStartCrossfade(base)).toBe(true);
    expect(shouldStartCrossfade({ ...base, positionMs: 170_000 })).toBe(false);
  });

  it("stays off when disabled, paused, repeating one or at the end of the queue", () => {
    expect(shouldStartCrossfade({ ...base, seconds: 0 })).toBe(false);
    expect(shouldStartCrossfade({ ...base, playing: false })).toBe(false);
    expect(shouldStartCrossfade({ ...base, repeatOne: true })).toBe(false);
    expect(shouldStartCrossfade({ ...base, hasNext: false })).toBe(false);
    expect(shouldStartCrossfade({ ...base, started: true })).toBe(false);
  });

  it("skips tracks too short to fade and the very last moment", () => {
    expect(
      shouldStartCrossfade({ ...base, durationMs: 15_000, positionMs: 12_000 }),
    ).toBe(false);
    expect(shouldStartCrossfade({ ...base, positionMs: 179_900 })).toBe(false);
    expect(shouldStartCrossfade({ ...base, durationMs: Number.NaN })).toBe(
      false,
    );
  });
});

describe("clampCrossfadeSeconds", () => {
  it("keeps whole seconds between 1 and 15", () => {
    expect(clampCrossfadeSeconds(4)).toBe(4);
    expect(clampCrossfadeSeconds(40)).toBe(15);
    expect(clampCrossfadeSeconds(0)).toBe(1);
    expect(clampCrossfadeSeconds(2.6)).toBe(3);
    expect(clampCrossfadeSeconds("9")).toBe(6);
  });
});

describe("fadeOutGain", () => {
  it("goes from full to silent", () => {
    expect(fadeOutGain(0)).toBe(1);
    expect(fadeOutGain(1)).toBeCloseTo(0);
    expect(fadeOutGain(0.5)).toBeCloseTo(Math.SQRT1_2);
  });
});
