import type { Track } from "@/shared/types";

export interface PlaylistViewData {
  title: string;
  bio: string;
  countLabel: string;
  coverUrl: string;
  coverUrls: string[];
  tracks: Track[];
  durationMs?: number;
  revision: number;
}

export interface PlaylistPreview {
  title: string;
  subtitle: string | undefined;
  coverUrls: string[];
}
