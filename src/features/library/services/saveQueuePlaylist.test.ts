import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "@/shared/api";
import type { ApiUserPlaylist, ApiUserPlaylistItem } from "@/shared/api";
import { QueuePlaylistSave } from "./saveQueuePlaylist";

const track = (id: string) => ({
  id,
  title: id,
  artists: "Artist",
  coverUrl: "",
  durationMs: 8000,
  playCount: 0,
});
const playlist: ApiUserPlaylist = {
  id: "p",
  ownerId: "u1",
  author: null,
  sourcePlaylistId: null,
  title: "Queue",
  description: null,
  coverUrl: null,
  coverUrls: [],
  trackCount: 0,
  durationMs: 0,
  isPublic: false,
  createdAt: "",
  updatedAt: "",
  revision: 1,
};
const item = (id: string, position: number): ApiUserPlaylistItem => ({
  id: "i" + position,
  addedAt: "",
  track: { id, title: id, artists: [], durationMs: 8000 },
});
const addResult = (added: number, duplicates = 0) => ({
  added,
  duplicates,
  rejected: 0,
  overLimit: 0,
  playlist,
});

describe("Saving the queue", () => {
  afterEach(() => vi.restoreAllMocks());

  it("snapshots the full order, including repeats, and keeps local files on-device", async () => {
    vi.spyOn(api, "createPlaylist").mockResolvedValue(playlist);
    const bulk = vi
      .spyOn(api, "addPlaylistTracks")
      .mockResolvedValue(addResult(3));
    const entries = ["b", "local:file", "a", "b"].map(track);
    const job = new QueuePlaylistSave(entries);
    entries.reverse();
    entries[0].id = "changed";
    entries[0].title = "changed";
    await job.save(" Queue ");
    expect(job.localCount).toBe(1);
    expect(job.saved).toBe(3);
    expect(bulk.mock.calls[0][1]).toEqual(["b", "a", "b"]);
    expect(api.createPlaylist).toHaveBeenCalledWith({ title: "Queue" });
  });

  it("splits queues larger than 100 tracks into ordered batches", async () => {
    vi.spyOn(api, "createPlaylist").mockResolvedValue(playlist);
    const bulk = vi
      .spyOn(api, "addPlaylistTracks")
      .mockImplementation(async (_id, ids) => addResult(ids.length));
    const entries = Array.from({ length: 125 }, (_, i) => track(`t${i}`));
    const job = new QueuePlaylistSave(entries);
    await job.save("Large queue");
    expect(bulk).toHaveBeenCalledTimes(2);
    expect(bulk.mock.calls[0][1]).toHaveLength(100);
    expect(bulk.mock.calls[1][1]).toHaveLength(25);
    expect(bulk.mock.calls[1][1][0]).toBe("t100");
    expect(job.saved).toBe(125);
  });

  it("recovers an interrupted batch in the same playlist without re-adding accepted entries", async () => {
    const create = vi.spyOn(api, "createPlaylist").mockResolvedValue(playlist);
    const bulk = vi
      .spyOn(api, "addPlaylistTracks")
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValue(addResult(1));
    vi.spyOn(api, "readUserPlaylist").mockResolvedValue({
      notModified: false,
      playlist,
      owner: {
        username: null,
        displayName: null,
        avatarUrl: null,
      },
      items: [item("b", 0), item("a", 1)],
      nextCursor: null,
    });
    const job = new QueuePlaylistSave(["b", "a", "b"].map(track));
    await expect(job.save("Queue")).rejects.toThrow("timeout");
    await job.save("Queue");
    expect(create).toHaveBeenCalledOnce();
    expect(bulk.mock.lastCall?.[1]).toEqual(["b"]);
    expect(job.saved).toBe(3);
  });

  it("appends in order on older servers and reports duplicate conflicts", async () => {
    vi.spyOn(api, "createPlaylist").mockResolvedValue(playlist);
    vi.spyOn(api, "addPlaylistTracks").mockRejectedValue(
      new ApiError(405, "Method not allowed"),
    );
    const add = vi
      .spyOn(api, "addPlaylistTrack")
      .mockResolvedValueOnce(addResult(1))
      .mockRejectedValueOnce(new ApiError(409, "Already added"))
      .mockResolvedValueOnce(addResult(1));
    const job = new QueuePlaylistSave(["a", "a", "b"].map(track));
    await job.save("Queue");
    expect(add.mock.calls.map((call) => call[1])).toEqual(["a", "a", "b"]);
    expect(job.saved).toBe(2);
  });

  it("leaves the library untouched for an entirely local queue or blank title", async () => {
    const create = vi.spyOn(api, "createPlaylist");
    const localJob = new QueuePlaylistSave([track("local:file")]);
    await localJob.save("Queue");
    expect(localJob.localCount).toBe(1);
    expect(localJob.tracks).toHaveLength(0);

    const blankTitleJob = new QueuePlaylistSave([track("a")]);
    await blankTitleJob.save("   ");
    expect(create).not.toHaveBeenCalled();
  });
});
