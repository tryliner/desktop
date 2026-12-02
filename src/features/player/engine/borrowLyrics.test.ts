import { afterEach, describe, expect, it, vi } from "vitest";
import { playerEngine } from "./playerEngine";
import {
  api,
  type LyricsCandidate,
  type LyricsStreamEvent,
} from "@/shared/api";
import { linerDb } from "@/shared/storage";
import { lyricsCache } from "@/features/lyrics";
import type { Track } from "@/shared/types";

const track = (id: string): Track => ({
  id,
  title: `Song ${id}`,
  artists: `Artist ${id}`,
  durationMs: 180_000,
  coverUrl: `https://example.com/${id}.jpg`,
  playCount: 0,
});

const candidate: LyricsCandidate = {
  provider: "Musixmatch",
  contentKind: "line_synced",
  syncLevel: "line_level",
  lyrics: { format: "lrc", content: "[00:01.00]hello\n[00:03.00]world" },
  quality: { total: 80, match: 1, content: 1, sync: 1, source: 1, reasons: [] },
};

function streamOf(events: LyricsStreamEvent[]) {
  return async function* () {
    for (const event of events) yield event;
  };
}

describe("playerEngine.borrowLyrics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    lyricsCache.clear();
  });

  it("copies the source track's lyrics onto the target and locks them", async () => {
    vi.spyOn(linerDb, "getLyrics").mockResolvedValue(null);
    const put = vi.spyOn(linerDb, "putLyrics").mockResolvedValue();
    const stream = vi.spyOn(api, "streamLyrics").mockImplementation(
      streamOf([
        {
          type: "provider",
          provider: candidate.provider,
          status: "found",
          syncLevel: candidate.syncLevel,
          candidate,
        },
        { type: "done", cached: false },
      ]),
    );

    const ok = await playerEngine.borrowLyrics(track("yt"), track("sp"));

    expect(ok).toBe(true);
    expect(stream.mock.calls[0][0]).toBe("sp");
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        trackId: "yt",
        candidate,
        userLocked: true,
      }),
    );
    expect(lyricsCache.get("yt")?.candidate).toEqual(candidate);
  });

  it("reuses cached lyrics for the source without fetching", async () => {
    lyricsCache.set("sp", candidate);
    vi.spyOn(linerDb, "putLyrics").mockResolvedValue();
    const stream = vi.spyOn(api, "streamLyrics");

    const ok = await playerEngine.borrowLyrics(track("yt"), track("sp"));

    expect(ok).toBe(true);
    expect(stream).not.toHaveBeenCalled();
    expect(lyricsCache.get("yt")?.candidate).toEqual(candidate);
  });

  it("leaves the target alone when the source has no lyrics", async () => {
    vi.spyOn(linerDb, "getLyrics").mockResolvedValue(null);
    const put = vi.spyOn(linerDb, "putLyrics").mockResolvedValue();
    vi.spyOn(api, "streamLyrics").mockImplementation(
      streamOf([{ type: "done", cached: false, status: "not_found" }]),
    );

    const ok = await playerEngine.borrowLyrics(track("yt"), track("sp"));

    expect(ok).toBe(false);
    expect(put).not.toHaveBeenCalled();
    expect(lyricsCache.has("yt")).toBe(false);
  });
});

describe("playerEngine.saveLyricsForTrack", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    lyricsCache.clear();
  });

  it("saves a manually searched result as locked lyrics for the track", async () => {
    const put = vi.spyOn(linerDb, "putLyrics").mockResolvedValue();

    await playerEngine.saveLyricsForTrack(track("yt"), candidate);

    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({ trackId: "yt", candidate, userLocked: true }),
    );
    expect(lyricsCache.get("yt")?.candidate).toEqual(candidate);
  });
});
