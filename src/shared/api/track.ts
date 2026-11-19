import { mediaUrl } from "./media";

import type { Track as ContractTrack } from "../contracts";
import type { Track } from "../types";

// the view model the ui renders from an api / catalog Track: artists as one
// string plus the list, the cover url, 0 for an unknown duration
export function toClientTrack(source: ContractTrack | null | undefined): Track {
  if (!source) {
    return {
      id: "",
      title: "",
      artists: "",
      coverUrl: "",
      durationMs: 0,
      playCount: 0,
    };
  }

  const rawSourceArtists = source.artists as unknown;
  const rawArtists = Array.isArray(rawSourceArtists)
    ? rawSourceArtists
    : typeof rawSourceArtists === "string" && rawSourceArtists.trim()
      ? [rawSourceArtists]
      : [];

  const artistList = rawArtists.map((artist) => {
    if (typeof artist === "string") {
      return { id: "", name: artist };
    }
    const item = artist as
      { id?: string | null; name?: string } | null | undefined;
    return {
      id: item?.id ?? "",
      name: item?.name ?? "",
    };
  });

  const artistsString =
    typeof rawSourceArtists === "string"
      ? rawSourceArtists
      : artistList
          .map((artist) => artist.name)
          .filter(Boolean)
          .join(", ");

  const rawCoverUrl = (source as Record<string, unknown>).coverUrl;

  return {
    id: source.id ?? "",
    title: source.title ?? "",
    artists: artistsString,
    artistList: artistList.length > 0 ? artistList : undefined,
    artistId: artistList.find((artist) => artist.id)?.id,
    coverUrl: source.cover
      ? mediaUrl(source.cover.url)
      : typeof rawCoverUrl === "string"
        ? rawCoverUrl
        : "",
    durationMs: source.durationMs ?? 0,
    playCount: 0,
    ...(source.plays !== undefined ? { plays: source.plays } : {}),
    explicit: source.explicit,
    ...(source.audioVariant ? { audioVariant: source.audioVariant } : {}),
    album: source.album,
  };
}
