import { describe, expect, it, vi } from "vitest";
import {
  CURSOR_OVERLAP_MS,
  FIRST_SINCE,
  syncLyricsChanges,
  type LyricsChangeDeps,
  type LyricsChanges,
} from "./lyricsChanges";

const NOW = Date.parse("2026-12-04T12:00:00.000Z");

function setup(answer: LyricsChanges | Error, cursor: string | null = null) {
  const written: string[] = [];
  const deps = {
    fetchChanges: vi.fn(async () => {
      if (answer instanceof Error) throw answer;
      return answer;
    }),
    markStale: vi.fn(async () => {}),
    markAllStale: vi.fn(async () => {}),
    forgetMemory: vi.fn(),
    forgetAllMemory: vi.fn(),
    refreshCurrent: vi.fn(),
    readCursor: () => cursor,
    writeCursor: (value: string) => written.push(value),
    now: () => NOW,
  } satisfies LyricsChangeDeps;
  return { deps, written };
}

describe("syncing the tracks whose lyrics changed", () => {
  it("asks from the very beginning on the first run so earlier edits count too", async () => {
    const { deps } = setup({
      ids: [],
      now: new Date(NOW).toISOString(),
      reset: false,
    });
    await syncLyricsChanges(deps);
    expect(deps.fetchChanges).toHaveBeenCalledWith(FIRST_SINCE);
  });

  it("asks from the stored cursor afterwards", async () => {
    const cursor = "2026-12-04T10:00:00.000Z";
    const { deps } = setup(
      { ids: [], now: new Date(NOW).toISOString(), reset: false },
      cursor,
    );
    await syncLyricsChanges(deps);
    expect(deps.fetchChanges).toHaveBeenCalledWith(cursor);
  });

  it("marks only the changed tracks stale and refreshes the one playing", async () => {
    const { deps, written } = setup({
      ids: ["a", "b"],
      now: new Date(NOW).toISOString(),
      reset: false,
    });
    await syncLyricsChanges(deps);
    expect(deps.markStale).toHaveBeenCalledWith(["a", "b"]);
    expect(deps.forgetMemory).toHaveBeenCalledWith(["a", "b"]);
    expect(deps.markAllStale).not.toHaveBeenCalled();
    expect(deps.refreshCurrent).toHaveBeenCalledWith(new Set(["a", "b"]));
    expect(written).toEqual([new Date(NOW - CURSOR_OVERLAP_MS).toISOString()]);
  });

  it("touches nothing when nothing changed", async () => {
    const { deps, written } = setup({
      ids: [],
      now: new Date(NOW).toISOString(),
      reset: false,
    });
    await syncLyricsChanges(deps);
    expect(deps.markStale).not.toHaveBeenCalled();
    expect(deps.refreshCurrent).not.toHaveBeenCalled();
    expect(written).toHaveLength(1);
  });

  it("marks everything stale when the server asks for a reset", async () => {
    const { deps } = setup({
      ids: [],
      now: new Date(NOW).toISOString(),
      reset: true,
    });
    await syncLyricsChanges(deps);
    expect(deps.markAllStale).toHaveBeenCalled();
    expect(deps.forgetAllMemory).toHaveBeenCalled();
    expect(deps.refreshCurrent).toHaveBeenCalledWith(null);
  });

  it("keeps the cursor when the request fails, so the next run covers the gap", async () => {
    const { deps, written } = setup(new Error("offline"));
    await expect(syncLyricsChanges(deps)).rejects.toThrow("offline");
    expect(written).toEqual([]);
  });

  it("falls back to the local clock when the server time is unreadable", async () => {
    const { deps, written } = setup({ ids: [], now: "nope", reset: false });
    await syncLyricsChanges(deps);
    expect(written).toEqual([new Date(NOW - CURSOR_OVERLAP_MS).toISOString()]);
  });
});
