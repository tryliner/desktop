import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { audioExtension, mimeTypeFor, readLocalTrackTags } from "./metadata.js";
import type { LocalTrackLibrary } from "./library.js";
import {
  LOCAL_AUDIO_EXTENSIONS,
  type MixedPlaylistImportResult,
  type MixedPlaylistLocalEntryInput,
  type MixedPlaylistLocalItem,
  type MixedPlaylistLocalItemView,
  type MixedPlaylistOverlay,
  type MixedPlaylistOverlayView,
} from "./types.js";

const SUPPORTED = new Set<string>(LOCAL_AUDIO_EXTENSIONS);
const FILE_ID_PATTERN = /^[a-f0-9]{20}$/;
const LOCAL_PREFIX = "local:";

function fileIdFromTrackId(trackId: string): string {
  return trackId.startsWith(LOCAL_PREFIX)
    ? trackId.slice(LOCAL_PREFIX.length)
    : trackId;
}

async function hashFile(filePath: string): Promise<string> {
  const hash = crypto.createHash("sha1");
  await pipeline(fs.createReadStream(filePath), hash);
  return hash.digest("hex").slice(0, 20);
}

async function isReadableFile(filePath: string): Promise<boolean> {
  try {
    await fsp.access(filePath, fs.constants.R_OK);
    const stat = await fsp.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function resolveSafePath(source: string): Promise<string> {
  try {
    return await fsp.realpath(source);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EPERM" || code === "EACCES") {
      const lstat = await fsp.lstat(source);
      if (!lstat.isSymbolicLink()) {
        return path.resolve(source);
      }
    }
    throw err;
  }
}

export class MixedPlaylistStore {
  private overlays: Record<string, MixedPlaylistOverlay> | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly root: string,
    private readonly library: LocalTrackLibrary,
  ) {}

  private get indexPath() {
    return path.join(this.root, "mixed-playlists.json");
  }

  private coverPath(coverFile: string) {
    return path.join(this.root, "covers", coverFile);
  }

  private serialized<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async load(): Promise<Record<string, MixedPlaylistOverlay>> {
    if (this.overlays) return this.overlays;
    try {
      const raw = JSON.parse(await fsp.readFile(this.indexPath, "utf8"));
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        this.overlays = raw as Record<string, MixedPlaylistOverlay>;
      } else {
        this.overlays = {};
      }
    } catch {
      this.overlays = {};
    }
    return this.overlays;
  }

  private async save(overlays: Record<string, MixedPlaylistOverlay>) {
    await fsp.mkdir(this.root, { recursive: true });
    const temp = `${this.indexPath}.tmp`;
    await fsp.writeFile(temp, JSON.stringify(overlays, null, 2), "utf8");
    await fsp.rename(temp, this.indexPath);
    this.overlays = overlays;
  }

  private async checkItemMissing(
    item: MixedPlaylistLocalItem,
  ): Promise<boolean> {
    if (item.filePath) {
      return !(await isReadableFile(item.filePath));
    }
    const located = await this.library.locate("audio", item.fileId);
    if (!located) return true;
    return !(await isReadableFile(located.path));
  }

  private async toView(
    overlay: MixedPlaylistOverlay,
  ): Promise<MixedPlaylistOverlayView> {
    const localItems: MixedPlaylistLocalItemView[] = await Promise.all(
      overlay.localItems.map(async (item) => ({
        ...item,
        missing: await this.checkItemMissing(item),
      })),
    );
    return {
      playlistId: overlay.playlistId,
      localItems,
      order: [...overlay.order],
      updatedAt: overlay.updatedAt,
    };
  }

  private ensureOverlay(
    overlays: Record<string, MixedPlaylistOverlay>,
    playlistId: string,
  ): MixedPlaylistOverlay {
    const existing = overlays[playlistId];
    if (existing) return existing;
    const created: MixedPlaylistOverlay = {
      playlistId,
      localItems: [],
      order: [],
      updatedAt: new Date().toISOString(),
    };
    overlays[playlistId] = created;
    return created;
  }

  listAll(): Promise<Record<string, MixedPlaylistOverlayView>> {
    return this.serialized(async () => {
      const overlays = await this.load();
      const result: Record<string, MixedPlaylistOverlayView> = {};
      for (const [id, overlay] of Object.entries(overlays)) {
        result[id] = await this.toView(overlay);
      }
      return result;
    });
  }

  get(playlistId: string): Promise<MixedPlaylistOverlayView | null> {
    return this.serialized(async () => {
      const overlays = await this.load();
      const overlay = overlays[playlistId];
      return overlay ? this.toView(overlay) : null;
    });
  }

  importFiles(
    playlistId: string,
    filePaths: string[],
    options?: { skipDuplicates?: boolean },
  ): Promise<MixedPlaylistImportResult> {
    return this.serialized(async () => {
      const skipDuplicates = options?.skipDuplicates ?? true;
      const overlays = { ...(await this.load()) };
      const overlay = {
        ...this.ensureOverlay(overlays, playlistId),
        localItems: [...(overlays[playlistId]?.localItems ?? [])],
        order: [...(overlays[playlistId]?.order ?? [])],
      };

      const existingTrackIds = new Set(
        overlay.localItems.map((item) => item.trackId),
      );
      const added: MixedPlaylistLocalItemView[] = [];
      const failed: string[] = [];
      let duplicates = 0;

      await fsp.mkdir(path.join(this.root, "covers"), { recursive: true });

      for (const source of filePaths) {
        try {
          const real = await resolveSafePath(source);
          const ext = audioExtension(real);
          if (!SUPPORTED.has(ext) || audioExtension(source) !== ext) {
            throw new Error("unsupported");
          }
          const stat = await fsp.stat(real);
          if (!stat.isFile()) throw new Error("not a file");

          const fileId = await hashFile(real);
          const trackId = `${LOCAL_PREFIX}${fileId}`;
          if (skipDuplicates && existingTrackIds.has(trackId)) {
            duplicates += 1;
            continue;
          }

          const tags = await readLocalTrackTags(real);
          const coverFile = tags.cover
            ? `${fileId}.${tags.cover.extension}`
            : undefined;
          if (tags.cover && coverFile) {
            await fsp.writeFile(this.coverPath(coverFile), tags.cover.data);
          }

          const itemId = `local-item:${crypto.randomUUID()}`;
          const item: MixedPlaylistLocalItem = {
            itemId,
            trackId,
            fileId,
            filePath: real,
            title: tags.title,
            artist: tags.artist,
            ...(tags.album ? { album: tags.album } : {}),
            durationMs: tags.durationMs,
            fileName: path.basename(source),
            mimeType: tags.mimeType,
            ...(coverFile ? { coverFile, coverVersion: Date.now() } : {}),
            addedAt: new Date().toISOString(),
          };

          overlay.localItems.push(item);
          overlay.order.push(`local:${itemId}`);
          existingTrackIds.add(trackId);
          added.push({ ...item, missing: false });
        } catch {
          failed.push(path.basename(source));
        }
      }

      if (added.length > 0) {
        overlay.updatedAt = new Date().toISOString();
        overlays[playlistId] = overlay;
        await this.save(overlays);
      }

      return {
        added,
        duplicates,
        failed,
        overlay: await this.toView(overlay),
      };
    });
  }

  addEntries(
    playlistId: string,
    entries: MixedPlaylistLocalEntryInput[],
    options?: { skipDuplicates?: boolean },
  ): Promise<MixedPlaylistImportResult> {
    return this.serialized(async () => {
      const skipDuplicates = options?.skipDuplicates ?? true;
      const overlays = { ...(await this.load()) };
      const overlay = {
        ...this.ensureOverlay(overlays, playlistId),
        localItems: [...(overlays[playlistId]?.localItems ?? [])],
        order: [...(overlays[playlistId]?.order ?? [])],
      };

      const existingTrackIds = new Set(
        overlay.localItems.map((item) => item.trackId),
      );
      const libraryRecords = await this.library.list();
      const libraryById = new Map(libraryRecords.map((r) => [r.id, r]));

      // Also index any existing referenced local items across playlists so copying
      // a reference track between playlists retains its filePath & coverFile.
      const existingRefByFileId = new Map<string, MixedPlaylistLocalItem>();
      for (const candidateOverlay of Object.values(overlays)) {
        for (const candidateItem of candidateOverlay.localItems) {
          if (
            candidateItem.filePath &&
            !existingRefByFileId.has(candidateItem.fileId)
          ) {
            existingRefByFileId.set(candidateItem.fileId, candidateItem);
          }
        }
      }

      const added: MixedPlaylistLocalItemView[] = [];
      const failed: string[] = [];
      let duplicates = 0;

      for (const entry of entries) {
        const fileId = fileIdFromTrackId(entry.trackId);
        if (!FILE_ID_PATTERN.test(fileId)) {
          failed.push(entry.title || entry.trackId);
          continue;
        }
        const trackId = `${LOCAL_PREFIX}${fileId}`;
        if (skipDuplicates && existingTrackIds.has(trackId)) {
          duplicates += 1;
          continue;
        }

        const libRecord = libraryById.get(fileId);
        const refRecord = existingRefByFileId.get(fileId);
        const filePath = entry.filePath ?? refRecord?.filePath;
        const coverFile =
          entry.coverFile ?? libRecord?.coverFile ?? refRecord?.coverFile;
        const fileName =
          entry.fileName ??
          libRecord?.fileName ??
          refRecord?.fileName ??
          (filePath ? path.basename(filePath) : `${fileId}.mp3`);
        const mimeType =
          entry.mimeType ??
          libRecord?.mimeType ??
          refRecord?.mimeType ??
          mimeTypeFor(fileName);

        const itemId = `local-item:${crypto.randomUUID()}`;
        const item: MixedPlaylistLocalItem = {
          itemId,
          trackId,
          fileId,
          ...(filePath ? { filePath } : {}),
          title:
            entry.title || libRecord?.title || refRecord?.title || fileName,
          artist: entry.artist ?? libRecord?.artist ?? refRecord?.artist ?? "",
          ...(entry.album || libRecord?.album || refRecord?.album
            ? { album: entry.album ?? libRecord?.album ?? refRecord?.album }
            : {}),
          durationMs:
            entry.durationMs ||
            libRecord?.durationMs ||
            refRecord?.durationMs ||
            0,
          fileName,
          mimeType,
          ...(coverFile ? { coverFile } : {}),
          addedAt: new Date().toISOString(),
        };

        overlay.localItems.push(item);
        overlay.order.push(`local:${itemId}`);
        existingTrackIds.add(trackId);
        added.push({
          ...item,
          missing: await this.checkItemMissing(item),
        });
      }

      if (added.length > 0) {
        overlay.updatedAt = new Date().toISOString();
        overlays[playlistId] = overlay;
        await this.save(overlays);
      }

      return {
        added,
        duplicates,
        failed,
        overlay: await this.toView(overlay),
      };
    });
  }

  removeItems(
    playlistId: string,
    itemIds: string[],
  ): Promise<MixedPlaylistOverlayView | null> {
    return this.serialized(async () => {
      const overlays = { ...(await this.load()) };
      const existing = overlays[playlistId];
      if (!existing) return null;

      const removing = new Set(itemIds);
      const nextItems = existing.localItems.filter(
        (item) => !removing.has(item.itemId),
      );
      const nextOrder = existing.order.filter((key) => {
        if (!key.startsWith("local:")) return true;
        return !removing.has(key.slice("local:".length));
      });

      if (nextItems.length === 0) {
        delete overlays[playlistId];
        await this.save(overlays);
        return null;
      }

      const updated: MixedPlaylistOverlay = {
        ...existing,
        localItems: nextItems,
        order: nextOrder,
        updatedAt: new Date().toISOString(),
      };
      overlays[playlistId] = updated;
      await this.save(overlays);
      return this.toView(updated);
    });
  }

  setOrder(
    playlistId: string,
    order: string[],
  ): Promise<MixedPlaylistOverlayView | null> {
    return this.serialized(async () => {
      const overlays = { ...(await this.load()) };
      const existing = overlays[playlistId];
      if (!existing) return null;

      const validLocalKeys = new Set(
        existing.localItems.map((item) => `local:${item.itemId}`),
      );
      const deduped: string[] = [];
      const seen = new Set<string>();
      for (const key of order) {
        if (typeof key !== "string" || !key || seen.has(key)) continue;
        if (key.startsWith("local:") && !validLocalKeys.has(key)) continue;
        seen.add(key);
        deduped.push(key);
      }
      // Ensure every local item remains represented even if omitted from input
      for (const item of existing.localItems) {
        const key = `local:${item.itemId}`;
        if (!seen.has(key)) deduped.push(key);
      }

      const updated: MixedPlaylistOverlay = {
        ...existing,
        order: deduped,
        updatedAt: new Date().toISOString(),
      };
      overlays[playlistId] = updated;
      await this.save(overlays);
      return this.toView(updated);
    });
  }

  relinkItem(
    playlistId: string,
    itemId: string,
    newFilePath: string,
  ): Promise<MixedPlaylistOverlayView | null> {
    return this.serialized(async () => {
      const overlays = { ...(await this.load()) };
      const existing = overlays[playlistId];
      if (!existing) return null;

      const targetIndex = existing.localItems.findIndex(
        (item) => item.itemId === itemId,
      );
      if (targetIndex < 0) return null;

      const real = await resolveSafePath(newFilePath);
      const ext = audioExtension(real);
      if (!SUPPORTED.has(ext) || audioExtension(newFilePath) !== ext) {
        throw new Error("unsupported");
      }
      const stat = await fsp.stat(real);
      if (!stat.isFile()) throw new Error("not a file");

      const target = existing.localItems[targetIndex];
      const oldFilePath = target.filePath;
      const tags = await readLocalTrackTags(real);
      await fsp.mkdir(path.join(this.root, "covers"), { recursive: true });

      let coverFile = target.coverFile;
      let coverVersion = target.coverVersion;
      if (tags.cover) {
        coverFile = `${target.fileId}.${tags.cover.extension}`;
        await fsp.writeFile(this.coverPath(coverFile), tags.cover.data);
        coverVersion = Date.now();
      }

      const applyRelink = (
        item: MixedPlaylistLocalItem,
      ): MixedPlaylistLocalItem => ({
        ...item,
        filePath: real,
        fileName: path.basename(newFilePath),
        mimeType: tags.mimeType,
        title: tags.title || item.title,
        artist: tags.artist || item.artist,
        ...(tags.album || item.album
          ? { album: tags.album ?? item.album }
          : {}),
        durationMs: tags.durationMs || item.durationMs,
        ...(coverFile ? { coverFile, coverVersion } : {}),
      });

      // Update target item and any other missing entries pointing at the same missing track/path
      const now = new Date().toISOString();
      for (const [id, overlay] of Object.entries(overlays)) {
        let changed = false;
        const nextItems = await Promise.all(
          overlay.localItems.map(async (item) => {
            const isTarget = id === playlistId && item.itemId === itemId;
            const sameMissingRef =
              !isTarget &&
              (item.trackId === target.trackId ||
                (oldFilePath && item.filePath === oldFilePath)) &&
              (await this.checkItemMissing(item));
            if (isTarget || sameMissingRef) {
              changed = true;
              return applyRelink(item);
            }
            return item;
          }),
        );
        if (changed) {
          overlays[id] = {
            ...overlay,
            localItems: nextItems,
            updatedAt: now,
          };
        }
      }

      await this.save(overlays);
      return this.toView(overlays[playlistId]);
    });
  }

  deletePlaylist(playlistId: string): Promise<void> {
    return this.serialized(async () => {
      const overlays = { ...(await this.load()) };
      if (!(playlistId in overlays)) return;
      delete overlays[playlistId];
      await this.save(overlays);
    });
  }

  async locateAudio(
    fileId: string,
  ): Promise<{ path: string; mimeType: string; isReference: boolean } | null> {
    if (!FILE_ID_PATTERN.test(fileId)) return null;
    const overlays = await this.load();
    let fallbackMissing: {
      path: string;
      mimeType: string;
      isReference: boolean;
    } | null = null;
    for (const overlay of Object.values(overlays)) {
      for (const item of overlay.localItems) {
        if (item.fileId !== fileId || !item.filePath) continue;
        if (await isReadableFile(item.filePath)) {
          return {
            path: item.filePath,
            mimeType: item.mimeType,
            isReference: true,
          };
        }
        fallbackMissing ??= {
          path: item.filePath,
          mimeType: item.mimeType,
          isReference: true,
        };
      }
    }
    return fallbackMissing;
  }

  async locateCover(fileId: string): Promise<{ path: string } | null> {
    if (!FILE_ID_PATTERN.test(fileId)) return null;
    const overlays = await this.load();
    for (const overlay of Object.values(overlays)) {
      for (const item of overlay.localItems) {
        if (item.fileId === fileId && item.coverFile) {
          return { path: this.coverPath(item.coverFile) };
        }
      }
    }
    return null;
  }

  async isTrackAvailable(trackId: string): Promise<boolean> {
    const fileId = fileIdFromTrackId(trackId);
    if (!FILE_ID_PATTERN.test(fileId)) return false;

    const ref = await this.locateAudio(fileId);
    if (ref) {
      if (await isReadableFile(ref.path)) return true;
    }

    const copied = await this.library.locate("audio", fileId);
    if (copied && (await isReadableFile(copied.path))) return true;
    return false;
  }
}
