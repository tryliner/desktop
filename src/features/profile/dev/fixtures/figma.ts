import type { Cover, Track } from "@/shared/contracts";
import type { ProfileModule } from "../../model/modules";

const FILLS = import.meta.glob<string>("../design/fills/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

export interface LabFixture {
  module: ProfileModule;
  avatarUrls?: (string | null)[];
  partnerName?: string | null;
}

export function figmaImage(refPrefix: string): string {
  const path = Object.keys(FILLS).find((key) =>
    key.slice(key.lastIndexOf("/") + 1).startsWith(refPrefix),
  );
  return path ? (FILLS[path] ?? "") : "";
}

export function figmaCover(refPrefix: string): Cover {
  return { url: figmaImage(refPrefix), width: null, height: null };
}

let trackId = 0;

export function figmaTrack(
  title: string,
  artist: string,
  coverRef: string,
): Track {
  trackId += 1;
  return {
    id: `figma-track-${trackId}`,
    title,
    artists: [{ id: null, name: artist }],
    durationMs: null,
    cover: figmaCover(coverRef),
  };
}

export const PLACED = {
  x: 0,
  y: 0,
  w: 2,
  h: 1,
  visibility: "everyone",
} as const;
