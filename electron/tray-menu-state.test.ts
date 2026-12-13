import { describe, expect, it } from "vitest";
import { trayMenuPlayer } from "./tray-menu-state";

describe("trayMenuPlayer", () => {
  it("is empty without a track", () => {
    expect(trayMenuPlayer(null)).toBeNull();
    expect(trayMenuPlayer({ status: "playing" })).toBeNull();
    expect(
      trayMenuPlayer({ status: "playing", track: { title: "" } }),
    ).toBeNull();
  });

  it("reads title, artist, cover and playing", () => {
    expect(
      trayMenuPlayer({
        status: "buffering",
        track: { title: "Song", artist: "Artist", cover: "https://x/y.jpg" },
      }),
    ).toEqual({
      title: "Song",
      artist: "Artist",
      cover: "https://x/y.jpg",
      playing: true,
    });
  });

  it("drops covers that are not https and treats paused as not playing", () => {
    expect(
      trayMenuPlayer({
        status: "paused",
        track: { title: "Song", artist: 3, cover: "file:///c.jpg" },
      }),
    ).toEqual({ title: "Song", artist: "", cover: null, playing: false });
  });
});
