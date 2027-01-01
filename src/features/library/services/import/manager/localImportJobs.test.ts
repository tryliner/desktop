import { describe, expect, it, vi } from "vitest";
import { getLocalImportHandler } from "@/shared/api/localImports";
import { finalizeImportedPlaylist } from "./finalizeImport";
import { createLocalImportJob, finalizeLocalImport } from "./localImportJobs";

vi.mock("./finalizeImport", () => ({ finalizeImportedPlaylist: vi.fn() }));

const track = { id: "abc", title: "Track", artists: [], durationMs: 1000 };
const result = { playlistId: "pl", saved: 1, overLimit: 0 };

describe("finalizeLocalImport", () => {
  it("saves once for overlapping calls and ignores completed jobs", async () => {
    const job = createLocalImportJob("spotify", "playlist");
    const save = vi
      .mocked(finalizeImportedPlaylist)
      .mockReset()
      .mockResolvedValue(result);
    const finalize = () => finalizeLocalImport(job.id, [track]);
    await Promise.all([finalize(), finalize()]);
    await finalize();
    expect(save).toHaveBeenCalledTimes(1);
    expect(getLocalImportHandler().getJob(job.id)?.playlistId).toBe("pl");
  });

  it("shares a failure and clears it on a successful retry", async () => {
    const job = createLocalImportJob("spotify", "playlist");
    let finish!: (value: typeof result) => void;
    const pending = new Promise<typeof result>((resolve) => {
      finish = resolve;
    });
    const save = vi
      .mocked(finalizeImportedPlaylist)
      .mockReset()
      .mockRejectedValueOnce(new Error("offline"))
      .mockReturnValue(pending);
    const finalize = () => finalizeLocalImport(job.id, [track]);
    const attempts = await Promise.allSettled([finalize(), finalize()]);
    expect(attempts.map((attempt) => attempt.status)).toEqual([
      "rejected",
      "rejected",
    ]);
    expect(save).toHaveBeenCalledTimes(1);
    const getJob = () => getLocalImportHandler().getJob(job.id);
    expect(getJob()?.finishedAt).toBeDefined();
    expect(getJob()?.error).toBeDefined();

    const retry = finalize();
    await vi.waitFor(() => expect(getJob()?.status).toBe("finalizing"));
    expect(getJob()?.error).toBeUndefined();
    expect(getJob()?.finishedAt).toBeUndefined();
    const overlapping = finalize();
    finish(result);
    await Promise.all([retry, overlapping]);
    expect(getJob()?.status).toBe("completed");
    expect(save).toHaveBeenCalledTimes(2);
    expect(getJob()?.error).toBeUndefined();
  });
});
