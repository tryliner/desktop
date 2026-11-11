import type { Track, UserPlaylist } from "@/shared/contracts";
import type {
  ProfilePlaylist,
  ProfileRecentTrack,
  ProfileTrack,
} from "../model/types";

export function profileTrack(track: Track): ProfileTrack {
  return {
    title: track.title,
    artist: track.artists.map((artist) => artist.name).join(", "),
    coverUrl: track.cover?.url ?? "",
  };
}

export function recentTrack(
  track: Track,
  playedAt: string,
): ProfileRecentTrack {
  return { ...profileTrack(track), playedAt: Date.parse(playedAt) };
}

export function profilePlaylist(playlist: UserPlaylist): ProfilePlaylist {
  return {
    title: playlist.title,
    coverUrl: playlist.coverUrls[0] ?? "",
    trackCount: playlist.trackCount,
    durationMs: playlist.durationMs,
    isPublic: playlist.isPublic,
  };
}
