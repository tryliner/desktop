import path from "node:path";
import { BrowserWindow, app, dialog } from "electron";
import { handleTrusted } from "../ipc-guard.js";
import { LocalTrackLibrary } from "./library.js";
import { MixedPlaylistStore } from "./mixed-playlists.js";
import { handleLocalTrackScheme } from "./protocol.js";
import type { SavedTrackLibrary } from "../saved-tracks/library.js";
import {
  LOCAL_AUDIO_EXTENSIONS,
  type MixedPlaylistLocalEntryInput,
} from "./types.js";

const stringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      )
    : [];

const nonEmptyString = (value: unknown): string | null =>
  typeof value === "string" && value.trim().length > 0 ? value.trim() : null;

const entryInputList = (value: unknown): MixedPlaylistLocalEntryInput[] => {
  if (!Array.isArray(value)) return [];
  const entries: MixedPlaylistLocalEntryInput[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.trackId !== "string" || !item.trackId) continue;
    entries.push({
      trackId: item.trackId,
      ...(typeof item.filePath === "string" && item.filePath
        ? { filePath: item.filePath }
        : {}),
      title: typeof item.title === "string" ? item.title : "",
      artist: typeof item.artist === "string" ? item.artist : "",
      ...(typeof item.album === "string" && item.album
        ? { album: item.album }
        : {}),
      durationMs:
        typeof item.durationMs === "number" && Number.isFinite(item.durationMs)
          ? item.durationMs
          : 0,
      ...(typeof item.fileName === "string" && item.fileName
        ? { fileName: item.fileName }
        : {}),
      ...(typeof item.mimeType === "string" && item.mimeType
        ? { mimeType: item.mimeType }
        : {}),
      ...(typeof item.coverFile === "string" && item.coverFile
        ? { coverFile: item.coverFile }
        : {}),
    });
  }
  return entries;
};

export function setupLocalTracks(saved: SavedTrackLibrary) {
  const root = path.join(app.getPath("userData"), "local-tracks");
  const library = new LocalTrackLibrary(root);
  const mixedPlaylists = new MixedPlaylistStore(root, library);
  handleLocalTrackScheme(library, saved, mixedPlaylists);

  handleTrusted("local-tracks:list", () => library.list());

  handleTrusted("local-tracks:import", (_event, paths: unknown) =>
    library.importFiles(stringList(paths)),
  );

  handleTrusted("local-tracks:pick", async (event) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.OpenDialogOptions = {
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Audio", extensions: [...LOCAL_AUDIO_EXTENSIONS] }],
    };
    const picked = owner
      ? await dialog.showOpenDialog(owner, options)
      : await dialog.showOpenDialog(options);
    if (picked.canceled || picked.filePaths.length === 0) return null;
    return library.importFiles(picked.filePaths);
  });

  handleTrusted("local-tracks:remove", (_event, ids: unknown) =>
    library.remove(stringList(ids)),
  );

  handleTrusted("local-tracks:remove-all", () => library.removeAll());

  handleTrusted("local-tracks:usage", () => library.usage());

  handleTrusted("local-tracks:check-available", (_event, trackId: unknown) => {
    const id = nonEmptyString(trackId);
    if (!id) return false;
    return mixedPlaylists.isTrackAvailable(id);
  });

  // Mixed playlists (local file references & interleaved order stay strictly on device)
  handleTrusted("mixed-playlists:list", () => mixedPlaylists.listAll());

  handleTrusted("mixed-playlists:get", (_event, playlistId: unknown) => {
    const id = nonEmptyString(playlistId);
    return id ? mixedPlaylists.get(id) : null;
  });

  handleTrusted(
    "mixed-playlists:import-files",
    (
      _event,
      playlistId: unknown,
      paths: unknown,
      options?: { skipDuplicates?: boolean },
    ) => {
      const id = nonEmptyString(playlistId);
      if (!id) return null;
      return mixedPlaylists.importFiles(id, stringList(paths), options);
    },
  );

  handleTrusted(
    "mixed-playlists:pick-files",
    async (
      event,
      playlistId: unknown,
      options?: { skipDuplicates?: boolean },
    ) => {
      const id = nonEmptyString(playlistId);
      if (!id) return null;
      const owner = BrowserWindow.fromWebContents(event.sender);
      const dialogOptions: Electron.OpenDialogOptions = {
        properties: ["openFile", "multiSelections"],
        filters: [
          { name: "MP3 Audio", extensions: ["mp3"] },
          { name: "All Audio", extensions: [...LOCAL_AUDIO_EXTENSIONS] },
        ],
      };
      const picked = owner
        ? await dialog.showOpenDialog(owner, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions);
      if (picked.canceled || picked.filePaths.length === 0) return null;
      return mixedPlaylists.importFiles(id, picked.filePaths, options);
    },
  );

  handleTrusted(
    "mixed-playlists:add-entries",
    (
      _event,
      playlistId: unknown,
      entries: unknown,
      options?: { skipDuplicates?: boolean },
    ) => {
      const id = nonEmptyString(playlistId);
      if (!id) return null;
      return mixedPlaylists.addEntries(id, entryInputList(entries), options);
    },
  );

  handleTrusted(
    "mixed-playlists:remove-items",
    (_event, playlistId: unknown, itemIds: unknown) => {
      const id = nonEmptyString(playlistId);
      if (!id) return null;
      return mixedPlaylists.removeItems(id, stringList(itemIds));
    },
  );

  handleTrusted(
    "mixed-playlists:set-order",
    (_event, playlistId: unknown, order: unknown) => {
      const id = nonEmptyString(playlistId);
      if (!id) return null;
      return mixedPlaylists.setOrder(id, stringList(order));
    },
  );

  handleTrusted(
    "mixed-playlists:relink-file",
    (_event, playlistId: unknown, itemId: unknown, filePath: unknown) => {
      const pid = nonEmptyString(playlistId);
      const iid = nonEmptyString(itemId);
      const fp = nonEmptyString(filePath);
      if (!pid || !iid || !fp) return null;
      return mixedPlaylists.relinkItem(pid, iid, fp);
    },
  );

  handleTrusted(
    "mixed-playlists:relink-pick",
    async (
      event,
      playlistId: unknown,
      itemId: unknown,
      titleHint?: unknown,
    ) => {
      const pid = nonEmptyString(playlistId);
      const iid = nonEmptyString(itemId);
      if (!pid || !iid) return null;
      const owner = BrowserWindow.fromWebContents(event.sender);
      const label = nonEmptyString(titleHint);
      const dialogOptions: Electron.OpenDialogOptions = {
        title: label ? `Locate "${label}"` : "Locate audio file",
        properties: ["openFile"],
        filters: [
          { name: "MP3 Audio", extensions: ["mp3"] },
          { name: "All Audio", extensions: [...LOCAL_AUDIO_EXTENSIONS] },
        ],
      };
      const picked = owner
        ? await dialog.showOpenDialog(owner, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions);
      if (picked.canceled || picked.filePaths.length === 0) return null;
      return mixedPlaylists.relinkItem(pid, iid, picked.filePaths[0]);
    },
  );

  handleTrusted("mixed-playlists:delete", (_event, playlistId: unknown) => {
    const id = nonEmptyString(playlistId);
    if (!id) return;
    return mixedPlaylists.deletePlaylist(id);
  });
}
