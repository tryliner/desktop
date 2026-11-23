import { describe, expect, it } from "vitest";
import { withoutUnavailable } from "./playerEngine";
import type { Track } from "@/shared/types";

const track = (id: string, unavailable = false): Track => ({
  id,
  title: id,
  artists: "",
  coverUrl: "",
  durationMs: 1000,
  playCount: 0,
  ...(unavailable ? { unavailable: true } : {}),
});

// an upcoming album: the first, third and last are not out yet
const album = [
  track("memo", true),
  track("trendz"),
  track("dc", true),
  track("step"),
  track("fomo", true),
];

describe("withoutUnavailable", () => {
  it("leaves a queue without unavailable tracks as it is", () => {
    const queue = [track("a"), track("b")];
    expect(withoutUnavailable(queue, queue[1]!, 1)).toEqual({
      queue,
      track: queue[1],
      index: 1,
    });
  });

  it("takes them out and points at the picked track", () => {
    const picked = withoutUnavailable(album, album[3]!)!;
    expect(picked.queue.map((t) => t.id)).toEqual(["trendz", "step"]);
    expect(picked.track.id).toBe("step");
    expect(picked.index).toBe(1);
  });

  it("starts play all on an unreleased first track from the next one out", () => {
    const picked = withoutUnavailable(album, album[0]!)!;
    expect(picked.track.id).toBe("trendz");
    expect(picked.index).toBe(0);
  });

  it("wraps round from an unreleased last track", () => {
    expect(withoutUnavailable(album, album[4]!, 4)!.track.id).toBe("trendz");
  });

  it("has nothing to play when no track is out", () => {
    expect(
      withoutUnavailable([track("x", true)], track("x", true)),
    ).toBeNull();
  });
});
