import type { UserPlaylist } from "@/shared/contracts";
import { figmaImage, PLACED, type LabFixture } from "./figma";

const TIMESTAMP = "2026-01-01T00:00:00.000Z";

function playlist(
  id: string,
  title: string,
  trackCount: number,
  durationMs: number,
  coverRef: string,
): UserPlaylist {
  return {
    id,
    ownerId: "figma-owner",
    title,
    description: null,
    isPublic: true,
    revision: 1,
    trackCount,
    durationMs,
    coverUrls: [figmaImage(coverRef)],
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "pinned_playlists",
    type: "pinned_playlists",
    state: "ready",
    data: {
      items: [
        playlist(
          "figma-playlist-1",
          "Ночная смена",
          48,
          10_260_000,
          "4cfb4c9153",
        ),
        playlist("figma-playlist-2", "Летнее", 12, 3_060_000, "93f3d93f4d"),
      ],
    },
  },
};
