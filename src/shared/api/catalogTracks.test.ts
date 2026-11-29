import { afterEach, describe, expect, it, vi } from "vitest";
import type { Track } from "@/shared/contracts";

const getTracks = vi.hoisted(() => vi.fn());
vi.mock("./clientCatalog", () => ({ clientCatalog: { getTracks } }));

import { withCatalogTracks } from "./catalogTracks";

const sent = (id: string, extra: Partial<Track> = {}): Track => ({
  id,
  title: `api ${id}`,
  artists: [{ id: null, name: "api artist" }],
  durationMs: 1000,
  ...extra,
});

afterEach(() => {
  getTracks.mockReset();
  vi.useRealTimers();
});

describe("withCatalogTracks", () => {
  it("takes what a track is from the catalogs, in the api's order, keeping what only the api knows", async () => {
    getTracks.mockResolvedValue(
      new Map<string, Track>([
        [
          "sc:1",
          {
            id: "sc:1",
            title: "real title",
            artists: [{ id: "sc_user_9", name: "real artist" }],
            durationMs: 0,
            cover: {
              url: "https://i1.sndcdn.com/a.jpg",
              width: 500,
              height: 500,
            },
          },
        ],
      ]),
    );

    const items = await withCatalogTracks([
      sent("yt1"),
      sent("sc:1", { audioVariant: "music-video" }),
    ]);

    expect(getTracks).toHaveBeenCalledWith(["yt1", "sc:1"]);
    expect(items[0]).toEqual(sent("yt1"));
    expect(items[1]).toEqual({
      id: "sc:1",
      title: "real title",
      artists: [{ id: "sc_user_9", name: "real artist" }],
      durationMs: 1000,
      audioVariant: "music-video",
      cover: { url: "https://i1.sndcdn.com/a.jpg", width: 500, height: 500 },
    });
  });

  it("plays with what the api sent when the catalogs fail or are too slow", async () => {
    getTracks.mockRejectedValueOnce(new Error("down"));
    await expect(withCatalogTracks([sent("a")])).resolves.toEqual([sent("a")]);

    vi.useFakeTimers();
    getTracks.mockReturnValueOnce(new Promise(() => {}));
    const pending = withCatalogTracks([sent("b")]);
    await vi.advanceTimersByTimeAsync(5000);
    await expect(pending).resolves.toEqual([sent("b")]);
  });
});
