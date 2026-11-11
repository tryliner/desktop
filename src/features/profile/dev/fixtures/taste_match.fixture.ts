import { figmaImage, PLACED, type LabFixture } from "./figma";

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "taste_match",
    type: "taste_match",
    state: "ready",
    data: {
      percent: 78,
      sharedArtists: [
        { id: "joji", name: "Joji" },
        { id: "glaive", name: "Glaive" },
        { id: "magdalena-bay", name: "Magdalena Bay" },
      ],
    },
  },
  avatarUrls: [figmaImage("02f7456fb6"), figmaImage("3cf838999b")],
  partnerName: "zeroxone",
};
