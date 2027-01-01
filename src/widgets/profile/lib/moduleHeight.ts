import type { ProfileModule } from "../model/types";

const TRACKS_SHOWN = 5;
const TITLE_BLOCK = 64;

function trackListHeight(count: number): number {
  return TITLE_BLOCK + Math.min(count, TRACKS_SHOWN) * 54 - 8;
}

export function moduleHeight(module: ProfileModule | undefined): number {
  switch (module?.kind) {
    case "top-tracks":
    case "recent":
      return trackListHeight(module.tracks.length);
    case "top-artists":
      return (
        TITLE_BLOCK +
        Math.ceil(Math.min(module.artists.length, TRACKS_SHOWN) * 0.8) * 42 -
        6
      );
    case "pinned-playlists":
      return module.playlists.length > 2 ? 384 : 194;
    case "saved-albums":
      return TITLE_BLOCK + 84;
    case "now-playing":
      return 88;
    default:
      return TITLE_BLOCK + 56;
  }
}
