import { describe, expect, it } from "vitest";
import type { PlaybackDevice } from "@/shared/realtime/protocol";
import { deviceRows, hasOthers } from "./devices";
import type { LinkView } from "./playbackLink";

const device = (deviceId: string, over: Partial<PlaybackDevice> = {}) => ({
  deviceId,
  kind: "desktop" as const,
  name: null,
  volume: null,
  sound: null,
  online: true,
  ...over,
});

const view = (over: Partial<LinkView> = {}): LinkView => ({
  role: "remote",
  self: "pc",
  devices: [device("phone", { kind: "ios" }), device("pc")],
  session: {
    index: 0,
    positionMs: 0,
    playing: true,
    rate: 1,
    shuffle: false,
    repeat: "off",
    endless: null,
    missing: [],
    term: 1,
    version: 1,
    queueVersion: 1,
    serverTime: 0,
    output: { deviceId: "phone", instanceId: "p", online: true },
    pending: null,
  },
  moving: null,
  notice: null,
  more: true,
  ...over,
});
const statuses = (over: Partial<LinkView> = {}) =>
  deviceRows(view(over), true).map(({ status }) => status);

describe("the device list", () => {
  it("puts this device first and says who plays", () => {
    expect(statuses()).toEqual(["here", "playing"]);
  });

  it("says what a move waits for", () => {
    const { session } = view();
    const pending = { term: 2, deviceId: "pc", deferred: true };
    expect(statuses({ session: { ...session!, pending } })[0]).toBe(
      "next_track",
    );
    expect(
      statuses({ session: { ...session!, pending }, more: false })[0],
    ).toBe("no_tracks");
    expect(statuses({ moving: "pc" })[0]).toBe("moving");
    expect(
      statuses({ notice: { deviceId: "phone", reason: "needs_tap" } })[1],
    ).toBe("needs_tap");
    expect(
      statuses({ notice: { deviceId: "pc", reason: "needs_tap" } })[0],
    ).toBe("play_here");
  });

  it("needs a second device", () => {
    const alone = { role: "output" as const, devices: [device("pc")] };
    expect(hasOthers(view(alone))).toBe(false);
    expect(hasOthers(view())).toBe(true);
  });
});
