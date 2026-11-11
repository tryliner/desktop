import { figmaCover, PLACED, type LabFixture } from "./figma";

const ARTISTS = [
  { name: "Drake", cover: "93c46cbb84" },
  { name: "Joji", cover: "24cca86bf8" },
  { name: "Olivia Rodrigo", cover: "95831e1dfb" },
  { name: "Glaive", cover: "e52f3e20a8" },
  { name: "Kanye West", cover: "0dc5ae04cd" },
];

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "top_artists",
    type: "top_artists",
    state: "ready",
    data: {
      range: "week",
      items: ARTISTS.map((artist, index) => ({
        artist: { id: `figma-artist-${index}`, name: artist.name },
        plays: 100 - index * 10,
        cover: figmaCover(artist.cover),
      })),
    },
  },
};
