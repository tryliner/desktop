import type { CatalogPlaylistDetails } from "@/shared/contracts";

export interface YoutubeAccountPlaylist {
  id: string;
  title: string;
  subtitle?: string;
  thumbnailUrl?: string;
}

export function hashYoutubeAccountKey(accountKey: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < accountKey.length; i += 1) {
    const code = accountKey.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193);
    h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function normalizeYoutubePlaylistId(playlistId: string): string {
  return playlistId.trim().replace(/^VL/, "");
}

export function hasYoutubePlaylistChanged(
  previous: CatalogPlaylistDetails,
  next: CatalogPlaylistDetails,
): boolean {
  if (
    previous.title !== next.title ||
    previous.author !== next.author ||
    previous.description !== next.description ||
    previous.cover?.url !== next.cover?.url ||
    previous.tracks.length !== next.tracks.length
  ) {
    return true;
  }
  for (let i = 0; i < previous.tracks.length; i += 1) {
    const prevTrack = previous.tracks[i];
    const nextTrack = next.tracks[i];
    if (
      prevTrack.id !== nextTrack.id ||
      prevTrack.title !== nextTrack.title ||
      prevTrack.durationMs !== nextTrack.durationMs ||
      prevTrack.cover?.url !== nextTrack.cover?.url
    ) {
      return true;
    }
  }
  return false;
}

export function haveYoutubePlaylistsChanged(
  previous: YoutubeAccountPlaylist[],
  next: YoutubeAccountPlaylist[],
): boolean {
  if (previous.length !== next.length) return true;
  for (let i = 0; i < previous.length; i += 1) {
    const prevItem = previous[i];
    const nextItem = next[i];
    if (
      prevItem.id !== nextItem.id ||
      prevItem.title !== nextItem.title ||
      prevItem.subtitle !== nextItem.subtitle ||
      prevItem.thumbnailUrl !== nextItem.thumbnailUrl
    ) {
      return true;
    }
  }
  return false;
}
