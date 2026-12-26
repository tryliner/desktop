import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.fn();
const clientRadio = vi.fn();
const clientTracks = vi.fn();

vi.mock("../http/request", () => ({ request }));
vi.mock("../clientCatalog", () => ({
  clientCatalog: { getRadio: clientRadio, getTracks: clientTracks },
}));
vi.mock("@/shared/utils/logger", () => ({ log: vi.fn() }));

const { catalogApi } = await import("./catalog");
const { forgetRadioOrigins, radioPlayContext } = await import("../radioOrigin");
const { ApiError } = await import("../apiError");
const { useAudioPrefsStore } = await import("@/shared/config/audioPrefsStore");

const track = (id: string) => ({
  id,
  title: id,
  artists: [{ id: null, name: "a" }],
});

describe("catalogApi.getRadio", () => {
  beforeEach(() => {
    request.mockReset();
    clientRadio.mockReset();
    clientTracks.mockReset().mockResolvedValue(new Map());
    forgetRadioOrigins();
    useAudioPrefsStore.getState().setPreferOfficialAudio(false);
  });

  it("plays our station and tags its tracks with the station id", async () => {
    request.mockResolvedValueOnce({
      stationId: "s1",
      items: [track("t1"), track("t2")],
    });
    clientTracks.mockResolvedValueOnce(
      new Map([["t1", { ...track("t1"), title: "from the catalog" }]]),
    );
    const result = await catalogApi.getRadio("seed", { history: ["t2"], k: 5 });
    expect(result.items.map((item) => item.id)).toEqual(["t1"]);
    // the station picks the tracks, the catalog says what they are
    expect(clientTracks).toHaveBeenCalledWith(["t1"]);
    expect(result.items[0]!.title).toBe("from the catalog");
    expect(request.mock.calls[0]![0].path).toBe(
      "/v1/me/radio/seed?k=5&exclude=t2",
    );
    expect(radioPlayContext({ type: "radio", id: "seed" }, "t1")).toEqual({
      type: "radio",
      id: "liner:s1",
    });
    expect(clientRadio).not.toHaveBeenCalled();
  });

  it("falls back to youtube and reports what it played", async () => {
    request
      .mockRejectedValueOnce(
        new ApiError(404, "no station", "RADIO_SEED_UNKNOWN"),
      )
      .mockResolvedValueOnce(null);
    clientRadio.mockResolvedValueOnce({ items: [track("y1"), track("y2")] });
    const result = await catalogApi.getRadio("seed");
    expect(result.items.map((item) => item.id)).toEqual(["y1", "y2"]);
    const report = request.mock.calls[1]![0];
    expect(report.method).toBe("POST");
    expect(report.path).toBe("/v1/me/radio/seed/fallbacks");
    const body = JSON.parse(report.body);
    expect(body).toMatchObject({ provider: "youtube", trackIds: ["y1", "y2"] });
    expect(body.reason).toContain("RADIO_SEED_UNKNOWN");
    expect(radioPlayContext({ type: "radio", id: "seed" }, "y1")).toEqual({
      type: "radio",
      id: `youtube:${body.stationId}`,
    });
  });

  it("falls back when our answer is empty and still plays when the report fails", async () => {
    request
      .mockResolvedValueOnce({ stationId: "s2", items: [] })
      .mockRejectedValueOnce(new Error("offline"));
    clientRadio.mockResolvedValueOnce({ items: [track("sc:1")] });
    const result = await catalogApi.getRadio("sc:9");
    expect(result.items).toHaveLength(1);
    const body = JSON.parse(request.mock.calls[1]![0].body);
    expect(body).toMatchObject({
      provider: "soundcloud",
      reason: "empty answer",
    });
  });

  it("filters music videos out of radio when preferOfficialAudio is enabled", async () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    request.mockResolvedValueOnce({
      stationId: "s3",
      items: [track("atv1"), track("omv1")],
    });
    clientTracks.mockResolvedValueOnce(
      new Map([
        ["atv1", { ...track("atv1"), isMusicVideo: false }],
        ["omv1", { ...track("omv1"), isMusicVideo: true }],
      ]),
    );
    const result = await catalogApi.getRadio("seed");
    expect(result.items.map((item) => item.id)).toEqual(["atv1"]);
  });
});
