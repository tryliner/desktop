import { figmaTrack, PLACED, type LabFixture } from "./figma";

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "top_tracks",
    type: "top_tracks",
    state: "ready",
    data: {
      range: "month",
      listenedMs: (24 * 60 + 12) * 60_000,
      items: Array.from({ length: 5 }, (_, index) => ({
        track: figmaTrack("Schroom Clouds", "A$AP Rocky", "b13c5b6544"),
        plays: 64 - index * 7,
      })),
    },
  },
};
