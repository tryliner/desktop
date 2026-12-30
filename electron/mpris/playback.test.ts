import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import {
  metadataOf,
  setup,
  state,
  track,
  trackPath,
  watchPlayer,
} from "./test-helpers.js";

describe("MprisManager playback snapshot", () => {
  it("mirrors playback status and capability flags", async () => {
    const { manager, player } = await setup();
    const signals = watchPlayer(player!);

    manager.updateState(state({ status: "playing" }));
    expect(player!.PlaybackStatus).toBe("Playing");
    expect(player!.CanGoNext).toBe(true);
    expect(player!.CanGoPrevious).toBe(true);
    expect(player!.CanPlay).toBe(true);
    expect(player!.CanPause).toBe(true);
    expect(player!.CanSeek).toBe(true);
    expect(player!.CanControl).toBe(true);
    expect(signals.changed.at(-1)).not.toHaveProperty("Position");

    manager.updateState(state({ status: "loading" }));
    expect(player!.PlaybackStatus).toBe("Playing");

    manager.updateState(state({ status: "paused" }));
    expect(player!.PlaybackStatus).toBe("Paused");

    manager.updateState(state({ status: "error", track: null }));
    expect(player!.PlaybackStatus).toBe("Stopped");
    expect(player!.CanGoNext).toBe(false);
    expect(player!.CanSeek).toBe(false);

    manager.updateState(state({ status: "idle", track: null }));
    expect(player!.PlaybackStatus).toBe("Stopped");
    manager.dispose();
  });

  it("encodes track ids collision-free and omits unusable artwork", async () => {
    const now = () => 1_000;
    const { manager, player } = await setup({ now });

    manager.updateState(
      state({
        track: track({
          id: "abc/123:xyz",
          coverUrl: "blob:https://example.com/cover",
        }),
        durationMs: 0,
        positionMs: 0,
      }),
    );

    const metadata = metadataOf(player!);
    expect(metadata["mpris:trackid"]?.value).toBe(
      "/org/liner/track/6162632f3132333a78797a",
    );
    expect(metadata["xesam:title"]?.value).toBe("Song Title");
    expect(metadata["xesam:artist"]?.value).toEqual(["Artist"]);
    expect(metadata["xesam:album"]?.value).toBe("Album");
    expect(metadata["mpris:length"]?.value).toBe(200_000_000);
    expect(metadata["mpris:artUrl"]).toBeUndefined();

    manager.updateState(state({ track: track({ id: "abcdefghij-" }) }));
    const dashPath = metadataOf(player!)["mpris:trackid"]?.value;
    manager.updateState(state({ track: track({ id: "abcdefghij_" }) }));
    expect(metadataOf(player!)["mpris:trackid"]?.value).not.toBe(dashPath);
    expect(dashPath).toBe(trackPath("abcdefghij-"));

    manager.updateState(
      state({ track: track({ coverUrl: "file:///tmp/cover.jpg" }) }),
    );
    expect(metadataOf(player!)["mpris:artUrl"]?.value).toBe(
      "file:///tmp/cover.jpg",
    );

    manager.updateState(state({ track: null }));
    expect(metadataOf(player!)["mpris:trackid"]?.value).toBe(
      "/org/mpris/MediaPlayer2/TrackList/NoTrack",
    );
    manager.dispose();
  });

  it("ignores malformed renderer payloads", async () => {
    const { manager, player } = await setup();
    const signals = watchPlayer(player!);
    const badPayloads: unknown[] = [
      null,
      "bad",
      {},
      { ...state(), status: "unknown" },
      { ...state(), positionMs: Number.NaN },
      { ...state(), durationMs: -1 },
      { ...state(), volume: Number.POSITIVE_INFINITY },
      { ...state(), track: { id: "x" } },
      { ...state(), track: { ...track(), durationMs: -4 } },
      { ...state(), playbackRate: 0 },
      { ...state(), shuffle: "yes" },
      { ...state(), repeat: "sometimes" },
      { ...state(), explicitSeek: "yes" },
      { ...state(), volumeAckId: -1 },
      { ...state(), handledVolumeActionId: 1.5 },
    ];
    for (const payload of badPayloads) manager.updateState(payload);

    expect(signals.changed).toHaveLength(0);
    expect(signals.seeked).toHaveLength(0);
    expect(player!.PlaybackStatus).toBe("Stopped");
    expect(metadataOf(player!)["mpris:trackid"]?.value).toBe(
      "/org/mpris/MediaPlayer2/TrackList/NoTrack",
    );
    manager.dispose();
  });
});
