import { figmaTrack, PLACED, type LabFixture } from "./figma";

const WEEK_PLAYS = [3, 1, 2, 1, 3, 2, 4];

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "on_repeat",
    type: "on_repeat",
    state: "ready",
    data: {
      track: figmaTrack("Кусай локти", "MAYOT", "56131128f7"),
      plays: 23,
      days: WEEK_PLAYS.map((plays, index) => ({
        date: `2026-11-${String(2 + index).padStart(2, "0")}`,
        plays,
      })),
    },
  },
};
