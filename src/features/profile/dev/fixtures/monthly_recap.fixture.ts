import { figmaCover, figmaTrack, PLACED, type LabFixture } from "./figma";

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "monthly_recap",
    type: "monthly_recap",
    state: "ready",
    data: {
      month: "2026-10",
      minutes: 2469,
      genre: "Альтернатива",
      track: {
        track: figmaTrack("Luther", "Kendrick Lamar", "0f69a7d0a6"),
        plays: 71,
      },
      artist: {
        name: "Magdalena Bay",
        cover: figmaCover("918808d2e0"),
        plays: 71,
      },
    },
  },
};
