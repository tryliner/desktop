import { beforeEach, describe, expect, it } from "vitest";
import { createJSONStorage } from "zustand/middleware";
import { useLyricsStore } from "@/shared/lyrics/store/lyricsStore";

let saved: string | null = null;

async function restart(currentLyricsTrackId: string) {
  saved = JSON.stringify({
    state: { currentLyricsTrackId, trackOffsets: { "track-a": 400 } },
    version: 0,
  });
  await useLyricsStore.persist.rehydrate();
  useLyricsStore.getState().setLyricsState({
    currentLyricsTrackId,
    braccatoLyrics: [{ startTimeMs: 1000, durationMs: 1000, words: "A" }],
    syncedLines: [{ timeMs: 1000, text: "A" }],
  });
  return useLyricsStore.getState();
}

describe("lyrics offset after a restart", () => {
  beforeEach(() => {
    saved = null;
    useLyricsStore.persist.setOptions({
      storage: createJSONStorage(() => ({
        getItem: () => saved,
        setItem: () => undefined,
        removeItem: () => undefined,
      })),
    });
    useLyricsStore.getState().reset();
  });

  it("restores the saved offset of the active track", async () => {
    const state = await restart("track-a");
    expect(state.offsetMs).toBe(400);
    expect(state.syncedLines[0].timeMs).toBe(1400);
  });

  it("does not give an offset to a track without one", async () => {
    useLyricsStore.getState().setOffset(300);
    const state = await restart("track-b");
    expect(state.offsetMs).toBe(0);
    expect(state.syncedLines[0].timeMs).toBe(1000);
  });
});
