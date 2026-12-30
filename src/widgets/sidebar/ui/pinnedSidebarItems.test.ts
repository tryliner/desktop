import { afterEach, describe, expect, it, vi } from "vitest";
import type { PinnedSidebarItem } from "@/features/library";

const { playTrack } = vi.hoisted(() => ({
  playTrack: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/player", () => ({
  playerEngine: { playTrack },
}));

import {
  buildPinnedItemMenu,
  pinnedItemHref,
  pinnedItemTooltip,
  playPinnedTrack,
} from "./pinnedSidebarItems";

describe("pinnedSidebarItems helpers", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("builds navigation paths for albums and artists and omits href for tracks", () => {
    expect(
      pinnedItemHref({
        key: "album:a/b",
        kind: "album",
        id: "a/b",
        title: "Album",
      }),
    ).toBe("/collection?type=album&id=a%2Fb");

    expect(
      pinnedItemHref({
        key: "artist:ar 1",
        kind: "artist",
        id: "ar 1",
        title: "Artist",
      }),
    ).toBe("/artist?id=ar%201");

    expect(
      pinnedItemHref({
        key: "track:t1",
        kind: "track",
        id: "t1",
        title: "Song",
      }),
    ).toBeUndefined();
  });

  it("formats tooltips with subtitle for albums and tracks", () => {
    expect(
      pinnedItemTooltip({
        key: "track:t1",
        kind: "track",
        id: "t1",
        title: "Song",
        subtitle: "Artist",
      }),
    ).toBe("Song — Artist");

    expect(
      pinnedItemTooltip({
        key: "artist:ar1",
        kind: "artist",
        id: "ar1",
        title: "Artist",
        subtitle: "Ignored",
      }),
    ).toBe("Artist");
  });

  it("plays pinned tracks through playerEngine.playTrack", () => {
    const item: PinnedSidebarItem = {
      key: "track:t1",
      kind: "track",
      id: "t1",
      title: "Song",
      subtitle: "Artist",
      artistId: "ar1",
      coverUrl: "https://covers.example/t1.jpg",
      durationMs: 201_000,
    };

    playPinnedTrack(item);

    const expectedTrack = {
      id: "t1",
      title: "Song",
      artists: "Artist",
      artistId: "ar1",
      coverUrl: "https://covers.example/t1.jpg",
      durationMs: 201_000,
      playCount: 0,
    };
    expect(playTrack).toHaveBeenCalledExactlyOnceWith(
      expectedTrack,
      [expectedTrack],
      null,
      "https://covers.example/t1.jpg",
    );
  });

  it("builds unpin and reorder context menu items with boundary disabled states", () => {
    const unpinItem = vi.fn();
    const movePinnedItem = vi.fn();
    const item: PinnedSidebarItem = {
      key: "album:a1",
      kind: "album",
      id: "a1",
      title: "Album",
    };

    const firstMenu = buildPinnedItemMenu(item, 0, 2, {
      t: (key) => key,
      unpinItem,
      movePinnedItem,
    });
    expect(firstMenu.map((entry) => entry.id)).toEqual([
      "unpin",
      "move-up",
      "move-down",
    ]);
    expect(firstMenu[1].disabled).toBe(true);
    expect(firstMenu[2].disabled).toBe(false);

    firstMenu[0].onClick();
    firstMenu[2].onClick();
    expect(unpinItem).toHaveBeenCalledWith("album:a1");
    expect(movePinnedItem).toHaveBeenCalledWith("album:a1", "down");

    const lastMenu = buildPinnedItemMenu(item, 1, 2, {
      t: (key) => key,
      unpinItem,
      movePinnedItem,
    });
    expect(lastMenu[1].disabled).toBe(false);
    expect(lastMenu[2].disabled).toBe(true);
  });
});
