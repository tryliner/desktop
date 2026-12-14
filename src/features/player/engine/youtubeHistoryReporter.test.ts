import { describe, expect, it, vi } from "vitest";
import type { Track } from "@/shared/types";
import type { WatchtimeSegment } from "@/shared/youtube";
import { YoutubeHistoryReporter } from "./youtubeHistoryReporter";

const track = {
  id: "yt:dQw4w9WgXcQ",
  title: "Song",
  durationMs: 200_000,
} as Track;

function setup(enabled = true) {
  let now = 0;
  const markPlayed = vi.fn(async (_durationSec: number) => undefined);
  const reportWatchtime = vi.fn(
    async (_segment: WatchtimeSegment) => undefined,
  );
  const open = vi.fn(async (videoId: string) => ({
    videoId,
    client: "WEB_REMIX",
    markPlayed,
    reportWatchtime,
  }));
  const reporter = new YoutubeHistoryReporter({
    open,
    now: () => now,
    enabled: () => enabled,
  });
  const play = (fromSec: number, seconds: number) => {
    for (let s = 0; s <= seconds; s += 1) {
      reporter.update(true, (fromSec + s) * 1000);
      if (s < seconds) now += 1000;
    }
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { reporter, open, markPlayed, reportWatchtime, play, settle };
}

describe("YoutubeHistoryReporter", () => {
  it("does nothing for skips under 3 seconds", async () => {
    const t = setup();
    t.reporter.startTrack(track);
    t.play(0, 2);
    t.reporter.flush();
    await t.settle();
    expect(t.open).not.toHaveBeenCalled();
  });

  it("adds a play after 3 seconds and reports the listened segment", async () => {
    const t = setup();
    t.reporter.startTrack(track);
    t.play(0, 10);
    t.reporter.flush();
    await t.settle();
    expect(t.open).toHaveBeenCalledWith("dQw4w9WgXcQ");
    expect(t.markPlayed).toHaveBeenCalledWith(200);
    expect(t.reportWatchtime).toHaveBeenCalledTimes(1);
    expect(t.reportWatchtime.mock.calls[0]![0]).toMatchObject({
      startSec: 0,
      endSec: 10,
      final: true,
    });
  });

  it("sends watchtime every 30 seconds and splits segments on seek", async () => {
    const t = setup();
    t.reporter.startTrack(track);
    t.play(0, 31);
    t.play(100, 5);
    t.reporter.flush();
    await t.settle();
    const segments = t.reportWatchtime.mock.calls.map(([s]) => [
      s.startSec,
      s.endSec,
      s.final,
    ]);
    expect(segments).toEqual([
      [0, 30, false],
      [30, 31, false],
      [100, 105, true],
    ]);
  });

  it("reports a pause as a paused segment", async () => {
    const t = setup();
    t.reporter.startTrack(track);
    t.play(0, 5);
    t.reporter.update(false, 5000);
    await t.settle();
    expect(t.reportWatchtime.mock.calls[0]![0]).toMatchObject({
      startSec: 0,
      endSec: 5,
      state: "paused",
      final: false,
    });
  });

  it("skips local, soundcloud and disabled tracks", async () => {
    const off = setup(false);
    off.reporter.startTrack(track);
    off.play(0, 10);
    off.reporter.flush();

    const on = setup();
    on.reporter.startTrack({ ...track, id: "sc:12345" });
    on.play(0, 10);
    on.reporter.flush();
    await on.settle();
    expect(off.open).not.toHaveBeenCalled();
    expect(on.open).not.toHaveBeenCalled();
  });
});
