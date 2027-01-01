import {
  mediaUrl,
  toClientTrack,
  type ApiUserPlaylistDetails,
  type ApiUserPlaylistItem,
} from "@/shared/api";
import type { UserPlaylist } from "@/shared/contracts";
import type { Track } from "@/shared/types";
import type { LibraryPlaylistDetail, LibraryPlaylistSummary } from "./types";

function extractCovers(items: ApiUserPlaylistItem[]): string[] {
  return items
    .map((i) => (i.track.cover ? mediaUrl(i.track.cover.url) : ""))
    .filter(Boolean)
    .filter((url, idx, arr) => arr.indexOf(url) === idx)
    .slice(0, 4);
}

function toTrack(item: ApiUserPlaylistItem): Track {
  const base = toClientTrack(item.track);
  return {
    ...base,
    playlistItemId: item.id,
    addedAt: item.addedAt,
  };
}

export function toSummary(playlist: UserPlaylist): LibraryPlaylistSummary {
  const own = playlist.coverUrl ? mediaUrl(playlist.coverUrl) : "";
  const mosaic = playlist.coverUrls.map((url) => mediaUrl(url)).filter(Boolean);
  const coverUrls = own ? [own] : mosaic;
  return {
    ...playlist,
    coverUrl: coverUrls[0] ?? "",
    coverUrls,
    customCover: Boolean(own),
  };
}

export function toDetail({
  playlist,
  owner,
  items,
  nextCursor,
}: ApiUserPlaylistDetails): LibraryPlaylistDetail {
  const own = playlist.coverUrl ? mediaUrl(playlist.coverUrl) : "";
  const covers = own ? [own] : extractCovers(items);
  return {
    id: playlist.id,
    ownerId: playlist.ownerId,
    owner,
    author: playlist.author ?? null,
    title: playlist.title,
    description: playlist.description,
    trackCount: playlist.trackCount,
    coverUrl: covers[0] ?? "",
    coverUrls: covers,
    customCover: Boolean(own),
    revision: playlist.revision,
    isPublic: playlist.isPublic,
    tracks: items.map(toTrack),
    durationMs: playlist.durationMs,
    ...(nextCursor !== null ? { partial: true } : {}),
  };
}
