import { figmaTrack, PLACED, type LabFixture } from "./figma";

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "lyric_quote",
    type: "lyric_quote",
    state: "ready",
    data: {
      track: figmaTrack("Glipme Of Us", "Joji", "7a53db3b28"),
      line: "'Cause sometimes I look in her eyes, and that's where I find a glimpse of us",
    },
  },
};
