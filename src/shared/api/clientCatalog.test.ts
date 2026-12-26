import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchResult } from "@/shared/contracts";

const ytSearch = vi.hoisted(() => vi.fn());
const ytRadio = vi.hoisted(() => vi.fn());

vi.mock("@/shared/youtube", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/youtube")>();
  return {
    ...actual,
    innertubeCatalog: {
      ...actual.innertubeCatalog,
      search: ytSearch,
      getRadio: ytRadio,
    },
  };
});

vi.mock("@/shared/media/soundcloud", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/shared/media/soundcloud")>();
  return {
    ...actual,
    searchSoundCloudTracks: vi.fn().mockResolvedValue([]),
  };
});

import { clientCatalog } from "./clientCatalog";
import { useAudioPrefsStore } from "@/shared/config/audioPrefsStore";

afterEach(() => {
  ytSearch.mockReset();
  ytRadio.mockReset();
  useAudioPrefsStore.getState().setPreferOfficialAudio(false);
});

describe("clientCatalog official audio preference", () => {
  it("drops music videos before deduplicating search results when enabled", async () => {
    const items: SearchResult[] = [
      {
        type: "track",
        id: "omv11111111",
        title: "Blinding Lights",
        artists: [{ id: "UCw", name: "The Weeknd" }],
        durationMs: 201_000,
        isMusicVideo: true,
      },
      {
        type: "track",
        id: "atv11111111",
        title: "Blinding Lights",
        artists: [{ id: "UCw", name: "The Weeknd" }],
        durationMs: 200_000,
        isMusicVideo: false,
      },
      { type: "artist", id: "UCw", name: "The Weeknd" },
    ];
    ytSearch.mockResolvedValue(items);

    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    const filtered = await clientCatalog.search("blinding lights", "all");
    expect(filtered.items.map((item) => item.id)).toEqual([
      "atv11111111",
      "UCw",
    ]);

    useAudioPrefsStore.getState().setPreferOfficialAudio(false);
    const unfiltered = await clientCatalog.search("blinding lights", "all");
    expect(unfiltered.items[0]?.id).toBe("omv11111111");
  });

  it("filters music videos from YouTube radio when enabled and falls back if none are official", async () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    ytRadio.mockResolvedValueOnce({
      items: [
        {
          id: "omv1",
          title: "Video",
          artists: [{ id: null, name: "A" }],
          durationMs: 180_000,
          isMusicVideo: true,
        },
        {
          id: "atv1",
          title: "Song",
          artists: [{ id: null, name: "A" }],
          durationMs: 180_000,
          isMusicVideo: false,
        },
      ],
    });
    const mixed = await clientCatalog.getRadio("seed", 10);
    expect(mixed.items.map((item) => item.id)).toEqual(["atv1"]);

    ytRadio.mockResolvedValueOnce({
      items: [
        {
          id: "omvOnly",
          title: "Video Only",
          artists: [{ id: null, name: "A" }],
          durationMs: 180_000,
          isMusicVideo: true,
        },
      ],
    });
    const onlyVideos = await clientCatalog.getRadio("seed", 10);
    expect(onlyVideos.items.map((item) => item.id)).toEqual(["omvOnly"]);
  });
});
