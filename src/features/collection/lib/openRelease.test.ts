import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchCollection, playTrack, clearQueue } = vi.hoisted(() => ({
  fetchCollection: vi.fn(),
  playTrack: vi.fn(),
  clearQueue: vi.fn(),
}));

vi.mock("../hooks/useCollection", () => ({ fetchCollection }));
vi.mock("@/shared/playback/engine/playerEngine", () => ({
  playerEngine: { playTrack, clearQueue },
}));

import { isSingleRelease, openRelease } from "./openRelease";

const track = (id: string) => ({ id, title: id });

describe("isSingleRelease", () => {
  it("knows a single by its type or one track", () => {
    expect(isSingleRelease({ releaseType: "single" })).toBe(true);
    expect(isSingleRelease({ trackCount: 1 })).toBe(true);
  });

  it("knows an album or ep", () => {
    expect(isSingleRelease({ trackCount: 12 })).toBe(false);
    expect(isSingleRelease({ releaseType: "ep" })).toBe(false);
  });

  it("does not guess without a hint", () => {
    expect(isSingleRelease({})).toBeUndefined();
  });
});

describe("openRelease", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("plays a single instead of opening it", async () => {
    fetchCollection.mockResolvedValue({
      coverUrl: "cover",
      tracks: [track("t1")],
    });
    const open = vi.fn();
    await openRelease("single1", open, { releaseType: "single" });
    expect(open).not.toHaveBeenCalled();
    expect(playTrack).toHaveBeenCalledWith(
      track("t1"),
      [track("t1")],
      "album:single1",
      "cover",
    );
  });

  it("opens a release youtube calls a single when it holds several tracks", async () => {
    fetchCollection.mockResolvedValue({
      coverUrl: "cover",
      tracks: [track("t1"), track("t2"), track("t3")],
    });
    const open = vi.fn();
    await openRelease("ep1", open, { releaseType: "single" });
    expect(open).toHaveBeenCalled();
    expect(playTrack).not.toHaveBeenCalled();
  });

  it("opens an album without loading it", async () => {
    const open = vi.fn();
    await openRelease("album1", open, { trackCount: 10 });
    expect(open).toHaveBeenCalled();
    expect(fetchCollection).not.toHaveBeenCalled();
  });

  it("plays an unknown release that turns out to have one track", async () => {
    fetchCollection.mockResolvedValue({ coverUrl: "", tracks: [track("t1")] });
    const open = vi.fn();
    await openRelease("unknown1", open);
    expect(open).not.toHaveBeenCalled();
    expect(playTrack).toHaveBeenCalled();
  });

  it("opens an unknown release with several tracks", async () => {
    fetchCollection.mockResolvedValue({
      coverUrl: "",
      tracks: [track("t1"), track("t2")],
    });
    const open = vi.fn();
    await openRelease("unknown2", open);
    expect(open).toHaveBeenCalled();
    expect(playTrack).not.toHaveBeenCalled();
  });

  it("opens the page when the release cannot be read in time", async () => {
    vi.useFakeTimers();
    fetchCollection.mockReturnValue(new Promise(() => undefined));
    const open = vi.fn();
    const pending = openRelease("slow1", open);
    await vi.advanceTimersByTimeAsync(400);
    await pending;
    expect(open).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
