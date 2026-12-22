import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LocalTrackLibrary } from "./library";
import { MixedPlaylistStore } from "./mixed-playlists";

describe("MixedPlaylistStore", () => {
  let root: string;
  let sources: string;
  let library: LocalTrackLibrary;
  let store: MixedPlaylistStore;

  const makeFile = async (name: string, content: string) => {
    const file = path.join(sources, name);
    await fs.writeFile(file, content);
    return file;
  };

  beforeEach(async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "liner-mixed-"));
    root = path.join(base, "local-tracks");
    sources = path.join(base, "music");
    await fs.mkdir(sources, { recursive: true });
    library = new LocalTrackLibrary(root);
    store = new MixedPlaylistStore(root, library);
  });

  afterEach(async () => {
    await fs.rm(path.dirname(root), { recursive: true, force: true });
  });

  it("imports local mp3 file references without duplicating audio bytes and persists across restarts", async () => {
    const mp3 = await makeFile(
      "Artist One - Midnight Drive.mp3",
      "mp3-bytes-1",
    );
    const result = await store.importFiles("pl-1", [mp3]);

    expect(result.added).toHaveLength(1);
    expect(result.failed).toEqual([]);
    expect(result.added[0]).toMatchObject({
      title: "Midnight Drive",
      artist: "Artist One",
      fileName: "Artist One - Midnight Drive.mp3",
      missing: false,
    });
    expect(result.added[0].filePath).toBeTruthy();

    // Audio file was NOT copied into userData/local-tracks/audio
    await expect(fs.access(path.join(root, "audio"))).rejects.toThrow();

    // Persists across a fresh store instance (simulated restart)
    const restarted = new MixedPlaylistStore(root, new LocalTrackLibrary(root));
    const loaded = await restarted.get("pl-1");
    expect(loaded?.localItems).toHaveLength(1);
    expect(loaded?.localItems[0].missing).toBe(false);
    expect(loaded?.order).toEqual([`local:${result.added[0].itemId}`]);
    expect(await restarted.isTrackAvailable(result.added[0].trackId)).toBe(
      true,
    );
  });

  it("detects missing referenced files when moved/deleted and supports relinking them", async () => {
    const original = await makeFile("Artist A - Track A.mp3", "audio-content");
    const { added } = await store.importFiles("pl-2", [original]);
    const item = added[0];

    // Move the file to a new path
    const moved = path.join(sources, "Moved - Track A.mp3");
    await fs.rename(original, moved);

    const missingView = await store.get("pl-2");
    expect(missingView?.localItems[0].missing).toBe(true);
    expect(await store.isTrackAvailable(item.trackId)).toBe(false);

    // Relink to the moved file
    const relinked = await store.relinkItem("pl-2", item.itemId, moved);
    expect(relinked?.localItems[0].missing).toBe(false);
    expect(relinked?.localItems[0].filePath).toBeTruthy();
    expect(path.basename(relinked?.localItems[0].filePath ?? "")).toBe(
      "Moved - Track A.mp3",
    );
    expect(await store.isTrackAvailable(item.trackId)).toBe(true);

    // Verify persisted after restart
    const restarted = new MixedPlaylistStore(root, new LocalTrackLibrary(root));
    const afterRestart = await restarted.get("pl-2");
    expect(afterRestart?.localItems[0].missing).toBe(false);
    expect(afterRestart?.localItems[0].filePath).toBe(
      relinked?.localItems[0].filePath,
    );
  });

  it("persists interleaved mixed order of online and local items and handles removal", async () => {
    const file1 = await makeFile("Local - Song One.mp3", "bytes-1");
    const file2 = await makeFile("Local - Song Two.mp3", "bytes-2");
    const res = await store.importFiles("pl-3", [file1, file2]);
    const [a, b] = res.added;

    const mixedOrder = [
      "online:srv-1",
      `local:${b.itemId}`,
      "online:srv-2",
      `local:${a.itemId}`,
    ];
    const ordered = await store.setOrder("pl-3", mixedOrder);
    expect(ordered?.order).toEqual(mixedOrder);

    const afterRemove = await store.removeItems("pl-3", [b.itemId]);
    expect(afterRemove?.localItems).toHaveLength(1);
    expect(afterRemove?.order).toEqual([
      "online:srv-1",
      "online:srv-2",
      `local:${a.itemId}`,
    ]);
  });

  it("adds existing LocalTrackLibrary tracks and marks them missing if removed from device", async () => {
    const file = await makeFile("Device - Demo.mp3", "demo-bytes");
    const imported = await library.importFiles([file]);
    const record = imported.added[0];

    const res = await store.addEntries("pl-4", [
      {
        trackId: `local:${record.id}`,
        title: record.title,
        artist: record.artist,
        durationMs: record.durationMs,
        fileName: record.fileName,
        mimeType: record.mimeType,
      },
    ]);

    expect(res.added).toHaveLength(1);
    expect(res.added[0].missing).toBe(false);

    // Removing from LocalTrackLibrary makes the playlist entry clearly indicate missing
    await library.remove([record.id]);
    const afterDelete = await store.get("pl-4");
    expect(afterDelete?.localItems[0].missing).toBe(true);
    expect(await store.isTrackAvailable(`local:${record.id}`)).toBe(false);
  });
});
