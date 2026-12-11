import type { Track } from "@/shared/types";

/** the artist line of a track: its `artists` text, else the names of its artist list */
export function trackArtistNames(
  track: Pick<Track, "artists" | "artistList"> | null | undefined,
): string {
  return (
    track?.artists ||
    track?.artistList
      ?.map((artist) => artist.name)
      .filter(Boolean)
      .join(", ") ||
    ""
  );
}
