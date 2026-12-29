import type { Track as CatalogTrack } from "@/shared/contracts";
import type { Track } from "@/shared/types/track";

export function trackSnapshot(
  track: Track,
  fallbackDuration = 0,
): CatalogTrack {
  const artists = track.artistList?.length
    ? track.artistList.map((artist) => ({
        id: artist.id || "unknown",
        name: artist.name,
      }))
    : track.artists
      ? track.artists.split(",").map((name) => ({
          id: track.artistId || "unknown",
          name: name.trim(),
        }))
      : [{ id: "unknown", name: "Unknown Artist" }];
  return {
    id: track.id,
    title: track.title || "Unknown Track",
    artists,
    album: track.album
      ? { id: track.album.id || "", title: track.album.title || "" }
      : undefined,
    cover: track.coverUrl
      ? { url: track.coverUrl, width: 512, height: 512 }
      : undefined,
    durationMs: track.durationMs || fallbackDuration,
  };
}
