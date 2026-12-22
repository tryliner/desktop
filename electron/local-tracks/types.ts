export interface LocalTrackRecord {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  fileName: string;
  audioFile: string;
  mimeType: string;
  coverFile?: string;
  byteSize: number;
  addedAt: number;
}

export interface LocalLibraryUsage {
  count: number;
  bytes: number;
}

export interface LocalImportResult {
  added: LocalTrackRecord[];
  duplicates: number;
  failed: string[];
}

export const LOCAL_AUDIO_EXTENSIONS = [
  "mp3",
  "flac",
  "m4a",
  "aac",
  "ogg",
  "opus",
  "wav",
  "webm",
] as const;

export interface MixedPlaylistLocalItem {
  itemId: string;
  trackId: string;
  fileId: string;
  /** Original path on device for file-referenced tracks. Never sent off device. */
  filePath?: string;
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  fileName: string;
  mimeType: string;
  coverFile?: string;
  coverVersion?: number;
  addedAt: string;
}

export interface MixedPlaylistLocalItemView extends MixedPlaylistLocalItem {
  missing: boolean;
}

export interface MixedPlaylistOverlay {
  playlistId: string;
  localItems: MixedPlaylistLocalItem[];
  /** Interleaved order keys: `online:<playlistItemId>` or `local:<itemId>` */
  order: string[];
  updatedAt: string;
}

export interface MixedPlaylistOverlayView {
  playlistId: string;
  localItems: MixedPlaylistLocalItemView[];
  order: string[];
  updatedAt: string;
}

export interface MixedPlaylistImportResult {
  added: MixedPlaylistLocalItemView[];
  duplicates: number;
  failed: string[];
  overlay: MixedPlaylistOverlayView;
}

export interface MixedPlaylistLocalEntryInput {
  trackId: string;
  filePath?: string;
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  fileName?: string;
  mimeType?: string;
  coverFile?: string;
}
