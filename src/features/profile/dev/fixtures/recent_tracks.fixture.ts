import { figmaTrack, PLACED, type LabFixture } from "./figma";

const MINUTES_AGO = [5, 6, 8, 10, 12];
const now = Date.now();

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "recent_tracks",
    type: "recent_tracks",
    state: "ready",
    data: {
      items: MINUTES_AGO.map((minutes) => ({
        track: figmaTrack("Оbjects In The Mirror", "Mac Miller", "aaee8887f0"),
        playedAt: new Date(now - minutes * 60_000 - 20_000).toISOString(),
      })),
    },
  },
};
