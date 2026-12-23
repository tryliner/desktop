// @vitest-environment jsdom
import React, { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { api, type PlaybackHistoryItem } from "@/shared/api";
import {
  useListeningHistory,
  type UseListeningHistoryResult,
} from "./useListeningHistory";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/shared/api", () => ({
  api: {
    getHistory: vi.fn(),
  },
  getAuthSession: () => ({ user: { id: "user-1" } }),
  toClientTrack: (track: PlaybackHistoryItem["track"]) => ({
    id: track.id,
    title: track.title,
    artists: track.artists.map((a) => a.name).join(", "),
    coverUrl: "",
    durationMs: track.durationMs ?? 0,
    playCount: 0,
    album: track.album,
  }),
}));

function makeHistoryItem(
  id: string,
  trackId: string,
  listenedAt: string,
  extra?: {
    album?: { id: string; title: string };
    context?: { type: string; id?: string } | null;
  },
): PlaybackHistoryItem {
  return {
    id,
    playbackSessionId: `ps-${id}`,
    listeningSessionId: "ls-1",
    track: {
      id: trackId,
      title: `Song ${trackId}`,
      artists: [{ id: "ar-1", name: "Artist" }],
      durationMs: 180_000,
      ...(extra?.album ? { album: extra.album } : {}),
    },
    playedDurationMs: 180_000,
    completionRate: 1,
    completed: true,
    skipped: false,
    loopCount: 0,
    hasSeekBackward: false,
    context: extra?.context ?? null,
    listenedAt,
  };
}

describe("useListeningHistory", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.clearAllMocks();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    document.body.removeChild(container);
  });

  function mountHook(pageSize = 2) {
    let state: UseListeningHistoryResult | undefined;
    function TestComponent() {
      state = useListeningHistory(pageSize);
      return null;
    }
    act(() => {
      root.render(<TestComponent />);
    });
    return () => state!;
  }

  it("loads initial page, resolves album fallback, and paginates with deduplication", async () => {
    const first = makeHistoryItem("evt-1", "t-1", "2026-05-15T10:00:00.000Z", {
      album: { id: "alb-1", title: "Album One" },
    });
    const second = makeHistoryItem("evt-2", "t-2", "2026-05-14T10:00:00.000Z", {
      context: { type: "album", id: "alb-2" },
    });
    const third = makeHistoryItem("evt-3", "t-3", "2026-05-12T10:00:00.000Z");

    vi.mocked(api.getHistory)
      .mockResolvedValueOnce({ items: [first, second], nextCursor: "cursor-2" })
      .mockResolvedValueOnce({ items: [second, third], nextCursor: null });

    const getState = mountHook(2);
    await act(async () => {
      await Promise.resolve();
    });

    expect(api.getHistory).toHaveBeenCalledWith(undefined, 2);
    expect(getState().isLoading).toBe(false);
    expect(getState().hasMore).toBe(true);
    expect(getState().entries.map((e) => e.id)).toEqual(["evt-1", "evt-2"]);
    expect(getState().entries[0].albumId).toBe("alb-1");
    expect(getState().entries[0].albumTitle).toBe("Album One");
    expect(getState().entries[1].albumId).toBe("alb-2");

    await act(async () => {
      await getState().loadMore();
    });

    expect(api.getHistory).toHaveBeenCalledWith("cursor-2", 2);
    expect(getState().hasMore).toBe(false);
    expect(getState().entries.map((e) => e.id)).toEqual([
      "evt-1",
      "evt-2",
      "evt-3",
    ]);
  });

  it("captures load errors and retries on refresh", async () => {
    vi.mocked(api.getHistory)
      .mockRejectedValueOnce(new Error("Network down"))
      .mockResolvedValueOnce({ items: [], nextCursor: null });

    const getState = mountHook(10);
    await act(async () => {
      await Promise.resolve();
    });

    expect(getState().error?.message).toBe("Network down");
    expect(getState().entries).toEqual([]);

    await act(async () => {
      getState().refresh();
      await Promise.resolve();
    });

    expect(getState().error).toBeNull();
    expect(api.getHistory).toHaveBeenCalledTimes(2);
  });
});
