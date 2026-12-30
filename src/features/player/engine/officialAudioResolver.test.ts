import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchResult } from "@/shared/contracts";

const searchRaw = vi.hoisted(() => vi.fn());
vi.mock("@/shared/youtube", () => ({ searchRaw }));

import {
  clearOfficialAudioCache,
  findOfficialAudioVersion,
  getCachedOfficialAudioVersion,
  hasMusicVideoTitleTag,
  stripVideoSuffix,
} from "./officialAudioResolver";

const MALCOLM = { id: "UCmalcolm", name: "Malcolm Todd" };

const omvTrack = {
  id: "omvRoommate",
  title: "Roommates",
  artists: "Malcolm Todd",
  artistList: [MALCOLM],
  durationMs: 192_000,
  isMusicVideo: true,
};

const songHit = (
  overrides: Partial<Extract<SearchResult, { type: "track" }>> = {},
): SearchResult => ({
  type: "track",
  id: "atvRoommate",
  title: "Roommates",
  artists: [MALCOLM],
  durationMs: 175_000,
  isMusicVideo: false,
  ...overrides,
});

afterEach(() => {
  searchRaw.mockReset();
  clearOfficialAudioCache();
});

describe("title video-tag helpers", () => {
  it("recognizes explicit music video tags without false positives", () => {
    expect(hasMusicVideoTitleTag("Roommates (Official Music Video)")).toBe(
      true,
    );
    expect(hasMusicVideoTitleTag("Roommates [Official Video]")).toBe(true);
    expect(hasMusicVideoTitleTag("Roommates (Music Video)")).toBe(true);
    expect(hasMusicVideoTitleTag("Roommates | Official Video")).toBe(true);
    expect(hasMusicVideoTitleTag("Roommates")).toBe(false);
    expect(hasMusicVideoTitleTag("Video Games")).toBe(false);
  });

  it("strips video suffixes and redundant artist prefixes while preserving qualifiers", () => {
    expect(
      stripVideoSuffix("Malcolm Todd - Roommates (Official Music Video)", [
        "Malcolm Todd",
      ]),
    ).toBe("Roommates");
    expect(stripVideoSuffix("DNA. (Live) [Official Video]")).toBe(
      "DNA. (Live)",
    );
  });
});

describe("findOfficialAudioVersion", () => {
  it("resolves an official ATV track even when the music video has a longer intro", async () => {
    searchRaw.mockResolvedValue([songHit()]);

    await expect(findOfficialAudioVersion(omvTrack, omvTrack.id)).resolves.toBe(
      "atvRoommate",
    );
    expect(searchRaw).toHaveBeenCalledWith(
      "Roommates Malcolm Todd",
      "track",
      undefined,
    );
  });

  it("strips video suffixes and matches featured tracks", async () => {
    searchRaw.mockResolvedValue([
      songHit({
        id: "atvStarboy1",
        title: "Starboy",
        artists: [
          { id: "UCweeknd", name: "The Weeknd" },
          { id: "UCdaft", name: "Daft Punk" },
        ],
        durationMs: 230_000,
      }),
    ]);

    const video = {
      id: "omvStarboy1",
      title: "The Weeknd - Starboy (Official Video) ft. Daft Punk",
      artists: "The Weeknd",
      artistList: [{ id: "UCweeknd", name: "The Weeknd" }],
      durationMs: 274_000,
      isMusicVideo: true,
    };

    await expect(findOfficialAudioVersion(video, video.id)).resolves.toBe(
      "atvStarboy1",
    );
  });

  it("prefers confirmed ATV tracks over unlabelled hits and closer durations", async () => {
    searchRaw.mockResolvedValue([
      songHit({
        id: "unlabelled1",
        durationMs: 192_000,
        isMusicVideo: undefined,
      }),
      songHit({ id: "atvFarther1", durationMs: 160_000, isMusicVideo: false }),
      songHit({ id: "atvClosest1", durationMs: 185_000, isMusicVideo: false }),
    ]);

    await expect(findOfficialAudioVersion(omvTrack, omvTrack.id)).resolves.toBe(
      "atvClosest1",
    );
  });

  it.each([
    ["a music video candidate", songHit({ isMusicVideo: true })],
    ["a remix version", songHit({ title: "Roommates (Remix)" })],
    ["a live version", songHit({ title: "Roommates (Live)" })],
    ["an instrumental version", songHit({ title: "Roommates (Instrumental)" })],
    [
      "a different artist with the same name",
      songHit({ artists: [{ id: "UCother", name: "Malcolm Todd" }] }),
    ],
    ["a much shorter snippet", songHit({ durationMs: 60_000 })],
    ["a much longer edit", songHit({ durationMs: 240_000 })],
    ["the same video id", songHit({ id: omvTrack.id })],
  ])("rejects %s", async (_label, candidate) => {
    searchRaw.mockResolvedValue([candidate]);
    await expect(
      findOfficialAudioVersion(omvTrack, omvTrack.id),
    ).resolves.toBeNull();
  });

  it("caches resolved ids and does not cache transient errors", async () => {
    searchRaw.mockRejectedValueOnce(new Error("offline"));
    await expect(
      findOfficialAudioVersion(omvTrack, omvTrack.id),
    ).resolves.toBeNull();
    expect(getCachedOfficialAudioVersion(omvTrack.id)).toBeUndefined();

    searchRaw.mockResolvedValueOnce([songHit()]);
    await expect(findOfficialAudioVersion(omvTrack, omvTrack.id)).resolves.toBe(
      "atvRoommate",
    );
    expect(getCachedOfficialAudioVersion(omvTrack.id)).toBe("atvRoommate");

    await expect(findOfficialAudioVersion(omvTrack, omvTrack.id)).resolves.toBe(
      "atvRoommate",
    );
    expect(searchRaw).toHaveBeenCalledTimes(2);
  });
});
