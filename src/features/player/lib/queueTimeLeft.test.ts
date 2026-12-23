import { describe, expect, it } from "vitest";
import type { Track } from "@/shared/types";
import {
  DEFAULT_SPEED_PITCH,
  type TrackSpeedPitchOverride,
} from "../engine/trackAudioOverrides";
import { queueTimeLeftMs, type QueueTimingState } from "./queueTimeLeft";

const MINUTE = 60_000;

function track(id: string, durationMs = 3 * MINUTE): Track {
  return {
    id,
    title: id,
    artists: "",
    coverUrl: "",
    durationMs,
    playCount: 0,
  };
}

function speed(playbackRate: number): TrackSpeedPitchOverride {
  return { ...DEFAULT_SPEED_PITCH, playbackRate };
}

function timing(patch: Partial<QueueTimingState> = {}): QueueTimingState {
  return {
    queue: [track("a"), track("b"), track("c")],
    currentIndex: 1,
    positionMs: MINUTE,
    durationMs: 3 * MINUTE,
    repeat: "off",
    playbackContext: null,
    playbackRate: 1,
    keepSpeedAcrossTracks: true,
    globalSpeedPitch: DEFAULT_SPEED_PITCH,
    trackAudioOverrides: {},
    ...patch,
  };
}

describe("queueTimeLeftMs", () => {
  it("adds the rest of the current track to the tracks after it", () => {
    expect(queueTimeLeftMs(timing())).toBe(5 * MINUTE);
  });

  it("uses the track's own length until the player knows it", () => {
    expect(queueTimeLeftMs(timing({ durationMs: 0 }))).toBe(5 * MINUTE);
  });

  it("follows the playback speed", () => {
    const state = timing({ playbackRate: 2, globalSpeedPitch: speed(2) });
    expect(queueTimeLeftMs(state)).toBe(2.5 * MINUTE);
  });

  it("goes back to normal speed when speed is not kept across tracks", () => {
    const state = timing({
      playbackRate: 2,
      globalSpeedPitch: speed(2),
      keepSpeedAcrossTracks: false,
    });
    expect(queueTimeLeftMs(state)).toBe(4 * MINUTE);
  });

  it("uses the speed saved for a track", () => {
    const state = timing({
      trackAudioOverrides: { c: { speedPitch: speed(1.5), updatedAt: 0 } },
    });
    expect(queueTimeLeftMs(state)).toBe(4 * MINUTE);
  });

  it("is unknown when the queue never ends", () => {
    expect(queueTimeLeftMs(timing({ repeat: "all" }))).toBeNull();
    expect(queueTimeLeftMs(timing({ repeat: "one" }))).toBeNull();
    expect(queueTimeLeftMs(timing({ playbackContext: "radio:a" }))).toBeNull();
  });

  it("is unknown when nothing is playing or a length is missing", () => {
    const queue = [track("a"), track("b"), track("c", 0)];
    expect(queueTimeLeftMs(timing({ currentIndex: -1 }))).toBeNull();
    expect(queueTimeLeftMs(timing({ queue }))).toBeNull();
  });
});
