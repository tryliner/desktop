import type {
  LocalTrackRecord,
  MixedPlaylistLocalItemView,
} from "../../../../electron/local-tracks/types";
import type { Track } from "@/shared/types";
import { localTrackCoverUrl, toLocalTrackId } from "./localTrackIds";

export type {
  LocalImportResult,
  LocalLibraryUsage,
  LocalTrackRecord,
  MixedPlaylistImportResult,
  MixedPlaylistLocalEntryInput,
  MixedPlaylistLocalItem,
  MixedPlaylistLocalItemView,
  MixedPlaylistOverlay,
  MixedPlaylistOverlayView,
} from "../../../../electron/local-tracks/types";

export function localRecordToTrack(record: LocalTrackRecord): Track {
  return {
    id: toLocalTrackId(record.id),
    title: record.title,
    artists: record.artist,
    coverUrl: record.coverFile ? localTrackCoverUrl(record.id) : "",
    durationMs: record.durationMs,
    playCount: 0,
    ...(record.album ? { album: { id: "", title: record.album } } : {}),
    localFileName: record.fileName,
    localMimeType: record.mimeType,
    ...(record.coverFile ? { localCoverFile: record.coverFile } : {}),
  };
}

export function mixedLocalItemToTrack(item: MixedPlaylistLocalItemView): Track {
  const coverBase = item.coverFile ? localTrackCoverUrl(item.fileId) : "";
  const coverUrl =
    coverBase && item.coverVersion
      ? `${coverBase}?v=${item.coverVersion}`
      : coverBase;
  return {
    id: item.trackId,
    playlistItemId: item.itemId,
    localItemId: item.itemId,
    title: item.title,
    artists: item.artist,
    coverUrl,
    durationMs: item.durationMs,
    playCount: 0,
    addedAt: item.addedAt,
    ...(item.album ? { album: { id: "", title: item.album } } : {}),
    localMissing: item.missing,
    ...(item.filePath ? { localFilePath: item.filePath } : {}),
    localFileName: item.fileName,
    localMimeType: item.mimeType,
    ...(item.coverFile ? { localCoverFile: item.coverFile } : {}),
  };
}
