import { figmaImage, PLACED, type LabFixture } from "./figma";

const CHANNEL_ORANGE = "a7be3a19ee";
const KC2D = "58994951f4";

const ALBUMS = [
  ["channel ORANGE", "Frank Ocean", CHANNEL_ORANGE],
  ["KC2D", "Mac Miller", KC2D],
  ["Gemini Rights", "Steve Lacy", CHANNEL_ORANGE],
  ["Blonde", "Frank Ocean", CHANNEL_ORANGE],
  ["Swimming", "Mac Miller", CHANNEL_ORANGE],
  ["Circles", "Mac Miller", CHANNEL_ORANGE],
  ["Take Care", "Drake", CHANNEL_ORANGE],
  ["Currents", "Tame Impala", CHANNEL_ORANGE],
] as const;

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "shelf",
    type: "shelf",
    state: "ready",
    data: {
      total: 8,
      items: ALBUMS.map(([title, artist, ref], index) => ({
        id: `figma-album-${index}`,
        title,
        artist,
        coverUrl: figmaImage(ref),
      })),
    },
  },
};
