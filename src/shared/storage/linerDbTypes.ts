import type { TrackArtist } from "@/shared/types";
import type {
  LyricsCandidate,
  LyricsSyncLevel,
} from "@/shared/contracts/lyrics";

export interface LyricsProviderOption {
  provider: string;
  syncLevel: LyricsSyncLevel;
  quality: number;
  candidate: LyricsCandidate;
}

export interface CachedTrackRecord {
  id: string;
  title: string;
  artists: string;
  artistId?: string;
  artistList?: TrackArtist[];
  albumTitle?: string;
  albumId?: string;
  coverUrl?: string;
  durationMs: number;
  savedAt: number;
}

export interface CachedAudioRecord {
  trackId: string;
  blob: Blob;
  mimeType: string;
  byteSize: number;
  savedAt: number;
  lastPlayedAt?: number;
}

export type CachedAudioEntry = Pick<
  CachedAudioRecord,
  "trackId" | "byteSize" | "savedAt" | "lastPlayedAt"
>;

export interface CachedLyricsRecord {
  trackId: string;
  syncLevel: LyricsSyncLevel;
  quality: number;
  activeProvider: string;
  availableProviders: LyricsProviderOption[];
  rawLyrics: string;
  rawFormat: string;
  candidate: LyricsCandidate;
  providers?: Record<string, LyricsCandidate>;
  etag?: string;
  lastCheckedAt: number;
  updatedAt: number;
  userLocked?: boolean;
  stale?: boolean;
}

export interface CachedArtistRecord {
  id: string;
  data: any;
  savedAt: number;
  lastCheckedAt: number;
}
