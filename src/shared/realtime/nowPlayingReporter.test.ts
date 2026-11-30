import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NowPlayingReporter } from "./nowPlayingReporter";
import { RealtimeError } from "./realtimeClient";

function setup() {
  const sink = {
    update: vi.fn(async () => ({})),
    clear: vi.fn(async () => ({})),
  };
  const reporter = new NowPlayingReporter(sink, () => Date.now());
  return { sink, reporter };
}

const playing = (trackId: string, positionMs = 0) => ({
  trackId,
  status: "playing",
  positionMs,
});

describe("NowPlayingReporter", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("sends only the track id on a track change", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("abcdefghijk"));
    await vi.advanceTimersByTimeAsync(500);

    expect(sink.update).toHaveBeenCalledWith({
      trackId: "abcdefghijk",
      positionMs: 0,
      playing: true,
    });
  });

  it("does not repeat itself while playback just moves along", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("abcdefghijk"));
    await vi.advanceTimersByTimeAsync(500);

    for (let second = 1; second <= 30; second++) {
      await vi.advanceTimersByTimeAsync(1_000);
      reporter.sample(playing("abcdefghijk", 500 + second * 1_000));
    }
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).toHaveBeenCalledTimes(1);
  });

  it("sends a pause, a resume and a seek", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("abcdefghijk"));
    await vi.advanceTimersByTimeAsync(500);

    reporter.sample({
      trackId: "abcdefghijk",
      status: "paused",
      positionMs: 5_000,
    });
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).toHaveBeenLastCalledWith({
      trackId: "abcdefghijk",
      positionMs: 5_000,
      playing: false,
    });

    reporter.sample(playing("abcdefghijk", 5_000));
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).toHaveBeenCalledTimes(3);

    reporter.sample(playing("abcdefghijk", 90_000));
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).toHaveBeenCalledTimes(4);
  });

  it("sends a seek while the track plays on and the player ticks", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("abcdefghijk"));
    await vi.advanceTimersByTimeAsync(500);

    // seek to 60 s, then timeupdate every 250 ms as playback goes on
    let position = 60_000;
    for (let tick = 0; tick < 8; tick++) {
      reporter.sample(playing("abcdefghijk", position));
      await vi.advanceTimersByTimeAsync(250);
      position += 250;
    }
    expect(sink.update).toHaveBeenCalledTimes(2);
    expect(sink.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ playing: true }),
    );
    const sent = (
      sink.update.mock.calls.at(-1) as unknown[] | undefined
    )?.[0] as {
      positionMs: number;
    };
    expect(sent.positionMs).toBeGreaterThanOrEqual(60_000);
  });

  it("settles skipping through tracks into one update", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("aaaaaaaaaaa"));
    await vi.advanceTimersByTimeAsync(100);
    reporter.sample(playing("bbbbbbbbbbb"));
    await vi.advanceTimersByTimeAsync(100);
    reporter.sample(playing("ccccccccccc"));
    await vi.advanceTimersByTimeAsync(500);

    expect(sink.update).toHaveBeenCalledTimes(1);
    expect(sink.update).toHaveBeenCalledWith(
      expect.objectContaining({ trackId: "ccccccccccc" }),
    );
  });

  it("clears when the player goes idle, once", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("abcdefghijk"));
    await vi.advanceTimersByTimeAsync(500);

    reporter.sample({ trackId: null, status: "idle", positionMs: 0 });
    reporter.sample({ trackId: null, status: "idle", positionMs: 0 });
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.clear).toHaveBeenCalledTimes(1);
  });

  it("never shares a local file", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("local:abc"));
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).not.toHaveBeenCalled();
    expect(sink.clear).not.toHaveBeenCalled();
  });

  it("clears a track the server refused instead of leaving the one before", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("aaaaaaaaaaa"));
    await vi.advanceTimersByTimeAsync(500);

    sink.update.mockRejectedValueOnce(new RealtimeError("not_found", "no"));
    reporter.sample(playing("bbbbbbbbbbb"));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sink.clear).toHaveBeenCalledTimes(1);

    // the refused track is not offered again while it plays on
    reporter.sample(playing("bbbbbbbbbbb", 10_000));
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).toHaveBeenCalledTimes(2);

    reporter.sample(playing("ccccccccccc"));
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ trackId: "ccccccccccc" }),
    );
  });

  it("keeps the track when the socket was only offline", async () => {
    const { sink, reporter } = setup();
    sink.update.mockRejectedValueOnce(new RealtimeError("closed", "down"));
    reporter.sample(playing("abcdefghijk"));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sink.clear).not.toHaveBeenCalled();
  });

  it("says it again after the socket signed in again", async () => {
    const { sink, reporter } = setup();
    reporter.sample(playing("abcdefghijk"));
    await vi.advanceTimersByTimeAsync(500);

    reporter.resend();
    await vi.advanceTimersByTimeAsync(500);
    expect(sink.update).toHaveBeenCalledTimes(2);
  });
});
