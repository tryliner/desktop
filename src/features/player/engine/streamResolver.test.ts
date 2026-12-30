import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchResult } from "@/shared/contracts";
import type { Track } from "@/shared/types";

const mocks = vi.hoisted(() => ({
  resolveDirectAudioStream: vi.fn(),
  searchRaw: vi.fn(),
  resolveSoundCloudStream: vi.fn(),
}));

vi.mock("@/shared/youtube", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/youtube")>();
  return {
    ...actual,
    resolveDirectAudioStream: mocks.resolveDirectAudioStream,
    searchRaw: mocks.searchRaw,
  };
});

vi.mock("@/shared/media/soundcloud", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/shared/media/soundcloud")>();
  return { ...actual, resolveSoundCloudStream: mocks.resolveSoundCloudStream };
});

import { resolvePlaybackStream } from "./streamResolver";
import { clearYoutubeStandInCache } from "./youtubeStandIn";
import { clearExactSongVersions } from "./exactSongVersion";
import { clearOfficialAudioCache } from "./officialAudioResolver";
import { useAudioPrefsStore } from "@/shared/config/audioPrefsStore";

const directStream = {
  url: "https://rr1.googlevideo.com/videoplayback?itag=251",
  mimeType: "audio/webm",
  codec: "opus" as const,
  bitrate: 135_000,
  itag: 251,
  expiresAt: "2030-01-01T00:00:00.000Z",
};

function track(
  id: string,
  title = "Blinding Lights",
  artists = "The Weeknd",
  durationMs = 200_000,
): Track {
  return { id, title, artists, durationMs, coverUrl: "", playCount: 0 };
}

function searchTrack(
  id: string,
  title: string,
  artist: string,
  durationMs: number,
): SearchResult {
  return {
    type: "track",
    id,
    title,
    artists: [{ id: `UC_${artist}`, name: artist }],
    durationMs,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  mocks.resolveDirectAudioStream.mockReset();
  mocks.searchRaw.mockReset();
  mocks.resolveSoundCloudStream.mockReset();
  clearYoutubeStandInCache();
});

describe("resolvePlaybackStream for youtube ids", () => {
  it("plays youtube tracks straight from googlevideo", async () => {
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    const stream = await resolvePlaybackStream(track("dQw4w9WgXcQ"));

    expect(stream).toMatchObject({
      url: directStream.url,
      expiresAtMs: Date.parse(directStream.expiresAt),
    });
    expect(mocks.resolveSoundCloudStream).not.toHaveBeenCalled();
  });

  it("surfaces the innertube error when youtube cannot play the track", async () => {
    mocks.resolveDirectAudioStream.mockRejectedValue(
      new Error("LOGIN_REQUIRED"),
    );

    await expect(resolvePlaybackStream(track("dQw4w9WgXcQ"))).rejects.toThrow(
      "LOGIN_REQUIRED",
    );
  });
});

describe("resolvePlaybackStream for ids of unknown sources", () => {
  it("plays the matching youtube track", async () => {
    mocks.searchRaw.mockResolvedValue([
      searchTrack("4NRXx6U8ABQ", "Blinding Lights", "The Weeknd", 200_040),
    ]);
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    const stream = await resolvePlaybackStream(track("local-file-1"));

    expect(mocks.resolveDirectAudioStream).toHaveBeenCalledWith("4NRXx6U8ABQ", {
      signal: undefined,
    });
    expect(stream).toMatchObject({ url: directStream.url });
  });

  it("fails when youtube has no matching track", async () => {
    mocks.searchRaw.mockResolvedValue([]);

    await expect(resolvePlaybackStream(track("local-file-2"))).rejects.toThrow(
      "No matching YouTube track found",
    );
  });
});

describe("resolvePlaybackStream for album rows that are not the song", () => {
  afterEach(() => clearExactSongVersions());

  it("plays the exact song version instead of the music video", async () => {
    mocks.searchRaw.mockResolvedValue([
      searchTrack("Fb3j_yuFh1s", "Blinding Lights", "The Weeknd", 200_000),
    ]);
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    await resolvePlaybackStream({
      ...track("NLZRYQMLDW4"),
      audioVariant: "music-video",
    });

    expect(mocks.resolveDirectAudioStream).toHaveBeenCalledWith("Fb3j_yuFh1s", {
      signal: undefined,
    });
  });

  it("keeps the album row when nothing matches exactly", async () => {
    mocks.searchRaw.mockResolvedValue([
      searchTrack(
        "Fb3j_yuFh1s",
        "Blinding Lights (Remix)",
        "The Weeknd",
        200_000,
      ),
    ]);
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    await resolvePlaybackStream({
      ...track("jvDZEoEdjzo"),
      audioVariant: "premium-only",
    });

    expect(mocks.resolveDirectAudioStream).toHaveBeenCalledWith("jvDZEoEdjzo", {
      signal: undefined,
    });
  });

  it("never searches for tracks that are already the song", async () => {
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    await resolvePlaybackStream(track("dQw4w9WgXcQ"));

    expect(mocks.searchRaw).not.toHaveBeenCalled();
  });
});

describe("resolvePlaybackStream with preferOfficialAudio enabled", () => {
  afterEach(() => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(false);
    clearOfficialAudioCache();
    clearExactSongVersions();
  });

  it("swaps an isMusicVideo track to its official ATV audio stream", async () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    mocks.searchRaw.mockResolvedValue([
      {
        ...searchTrack("atvRoommate", "Roommates", "Malcolm Todd", 175_000),
        isMusicVideo: false,
      },
    ]);
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    const stream = await resolvePlaybackStream({
      ...track("omvRoommate", "Roommates", "Malcolm Todd", 195_000),
      isMusicVideo: true,
    });

    expect(mocks.resolveDirectAudioStream).toHaveBeenCalledWith("atvRoommate", {
      signal: undefined,
    });
    expect(stream.resolvedVideoId).toBe("atvRoommate");
  });

  it("falls back to the original video id when no official ATV match exists", async () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    mocks.searchRaw.mockResolvedValue([]);
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    const stream = await resolvePlaybackStream({
      ...track("omvOnly1234", "Obscure Track", "Indie Artist", 200_000),
      isMusicVideo: true,
    });

    expect(mocks.resolveDirectAudioStream).toHaveBeenCalledWith("omvOnly1234", {
      signal: undefined,
    });
    expect(stream.resolvedVideoId).toBe("omvOnly1234");
  });

  it("falls back to the original video id if the official ATV stream fails", async () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    mocks.searchRaw.mockResolvedValue([
      {
        ...searchTrack("atvBlocked1", "Roommates", "Malcolm Todd", 175_000),
        isMusicVideo: false,
      },
    ]);
    mocks.resolveDirectAudioStream
      .mockRejectedValueOnce(new Error("UNPLAYABLE"))
      .mockResolvedValueOnce(directStream);

    const stream = await resolvePlaybackStream({
      ...track("omvFallback", "Roommates", "Malcolm Todd", 190_000),
      isMusicVideo: true,
    });

    expect(mocks.resolveDirectAudioStream).toHaveBeenNthCalledWith(
      1,
      "atvBlocked1",
      { signal: undefined },
    );
    expect(mocks.resolveDirectAudioStream).toHaveBeenNthCalledWith(
      2,
      "omvFallback",
      { signal: undefined },
    );
    expect(stream.resolvedVideoId).toBe("omvFallback");
  });

  it("switches to official audio when videoDetails reports OMV and reuses the cache", async () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    mocks.resolveDirectAudioStream
      .mockResolvedValueOnce({
        ...directStream,
        musicVideoType: "MUSIC_VIDEO_TYPE_OMV",
      })
      .mockResolvedValueOnce({
        ...directStream,
        url: "https://rr1.googlevideo.com/videoplayback?itag=251&atv=1",
        musicVideoType: "MUSIC_VIDEO_TYPE_ATV",
      })
      .mockResolvedValueOnce({
        ...directStream,
        url: "https://rr1.googlevideo.com/videoplayback?itag=251&atv=2",
        musicVideoType: "MUSIC_VIDEO_TYPE_ATV",
      });
    mocks.searchRaw.mockResolvedValue([
      {
        ...searchTrack("atvFromMeta", "Roommates", "Malcolm Todd", 175_000),
        isMusicVideo: false,
      },
    ]);

    const unflagged = track(
      "omvUnflag01",
      "Roommates",
      "Malcolm Todd",
      190_000,
    );
    const first = await resolvePlaybackStream(unflagged);
    expect(first.resolvedVideoId).toBe("atvFromMeta");
    expect(mocks.searchRaw).toHaveBeenCalledTimes(1);

    const second = await resolvePlaybackStream(unflagged);
    expect(second.resolvedVideoId).toBe("atvFromMeta");
    expect(mocks.searchRaw).toHaveBeenCalledTimes(1);
    expect(mocks.resolveDirectAudioStream).toHaveBeenLastCalledWith(
      "atvFromMeta",
      { signal: undefined },
    );
  });

  it("skips lookup when already confirmed ATV or when preferOfficialAudio is off", async () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    mocks.resolveDirectAudioStream.mockResolvedValue(directStream);

    await resolvePlaybackStream({
      ...track("atvConfirm1", "Roommates", "Malcolm Todd", 175_000),
      isMusicVideo: false,
    });
    expect(mocks.searchRaw).not.toHaveBeenCalled();

    useAudioPrefsStore.getState().setPreferOfficialAudio(false);
    await resolvePlaybackStream({
      ...track("omvOptOut01", "Roommates", "Malcolm Todd", 195_000),
      isMusicVideo: true,
    });
    expect(mocks.searchRaw).not.toHaveBeenCalled();
  });
});
