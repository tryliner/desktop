import { describe, expect, it } from "vitest";
import type { MixedPlaylistOverlayView } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import {
  buildPlaylistOrderKeys,
  extractMergedCovers,
  mergePlaylistTracks,
} from "./mixedPlaylistsStore";

const online = (id: string, itemId: string, coverUrl = ""): Track => ({
  id,
  playlistItemId: itemId,
  title: `Online ${id}`,
  artists: "Artist",
  coverUrl,
  durationMs: 180000,
  playCount: 0,
});

describe("mergePlaylistTracks", () => {
  it("interleaves online and local tracks using persisted order and appends new online items", () => {
    const serverTracks = [
      online("o1", "srv-1", "https://img/o1"),
      online("o2", "srv-2", "https://img/o2"),
      online("o3", "srv-3", "https://img/o3"),
    ];
    const overlay: MixedPlaylistOverlayView = {
      playlistId: "pl-1",
      localItems: [
        {
          itemId: "local-item:1",
          trackId: "local:aaaaaaaaaaaaaaaaaaaa",
          fileId: "aaaaaaaaaaaaaaaaaaaa",
          filePath: "C:\\Music\\track.mp3",
          title: "Local Track 1",
          artist: "Indie Band",
          durationMs: 210000,
          fileName: "track.mp3",
          mimeType: "audio/mpeg",
          coverFile: "aaaaaaaaaaaaaaaaaaaa.jpg",
          addedAt: "2026-01-01T00:00:00.000Z",
          missing: false,
        },
        {
          itemId: "local-item:2",
          trackId: "local:bbbbbbbbbbbbbbbbbbbb",
          fileId: "bbbbbbbbbbbbbbbbbbbb",
          filePath: "C:\\Music\\gone.mp3",
          title: "Missing Track",
          artist: "Unknown",
          durationMs: 120000,
          fileName: "gone.mp3",
          mimeType: "audio/mpeg",
          addedAt: "2026-01-02T00:00:00.000Z",
          missing: true,
        },
      ],
      order: [
        "local:local-item:1",
        "online:srv-2",
        "local:local-item:2",
        "online:srv-1",
      ],
      updatedAt: "2026-01-03T00:00:00.000Z",
    };

    const merged = mergePlaylistTracks(serverTracks, overlay);
    expect(merged.map((t) => t.id)).toEqual([
      "local:aaaaaaaaaaaaaaaaaaaa",
      "o2",
      "local:bbbbbbbbbbbbbbbbbbbb",
      "o1",
      "o3",
    ]);
    expect(merged[0].localMissing).toBe(false);
    expect(merged[0].coverUrl).toBe("liner-local://cover/aaaaaaaaaaaaaaaaaaaa");
    expect(merged[2].localMissing).toBe(true);

    // Order keys round-trip cleanly
    expect(buildPlaylistOrderKeys(merged)).toEqual([
      "local:local-item:1",
      "online:srv-2",
      "local:local-item:2",
      "online:srv-1",
      "online:srv-3",
    ]);

    // Merged covers include local embedded artwork first
    expect(extractMergedCovers(merged)).toEqual([
      "liner-local://cover/aaaaaaaaaaaaaaaaaaaa",
      "https://img/o2",
      "https://img/o1",
      "https://img/o3",
    ]);
  });

  it("appends newly imported local tracks after online tracks when no interleaved order exists yet", () => {
    const serverTracks = [online("o1", "srv-1"), online("o2", "srv-2")];
    const overlay: MixedPlaylistOverlayView = {
      playlistId: "pl-2",
      localItems: [
        {
          itemId: "local-item:1",
          trackId: "local:aaaaaaaaaaaaaaaaaaaa",
          fileId: "aaaaaaaaaaaaaaaaaaaa",
          filePath: "C:\\Music\\track.mp3",
          title: "Local Track 1",
          artist: "Indie Band",
          durationMs: 210000,
          fileName: "track.mp3",
          mimeType: "audio/mpeg",
          addedAt: "2026-01-01T00:00:00.000Z",
          missing: false,
        },
      ],
      order: ["local:local-item:1"],
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    const merged = mergePlaylistTracks(serverTracks, overlay);
    expect(merged.map((t) => t.id)).toEqual([
      "o1",
      "o2",
      "local:aaaaaaaaaaaaaaaaaaaa",
    ]);
  });
});
