import type { ApiUserPlaylistDetails } from "@/shared/api";
import type { UserPlaylist } from "@/shared/contracts";
import type { Track } from "@/shared/types";

export interface LibraryPlaylistSummary {
  id: string;
  title: string;
  description: string | null;
  trackCount: number;
  coverUrl: string;
  coverUrls: string[];
  customCover: boolean;
  updatedAt: string;
  createdAt: string;
  revision: number;
  isPublic: boolean;
  author?: UserPlaylist["author"];
  sourcePlaylistId?: string | null;
}

export interface LibraryPlaylistDetail {
  id: string;
  ownerId: string;
  owner: ApiUserPlaylistDetails["owner"];
  author: UserPlaylist["author"];
  title: string;
  description: string | null;
  trackCount: number;
  coverUrl: string;
  coverUrls: string[];
  customCover: boolean;
  revision: number;
  isPublic: boolean;
  tracks: Track[];
  durationMs?: number;
  partial?: boolean;
}

export interface PlaylistList {
  playlists: LibraryPlaylistSummary[];
  total: number;
}
