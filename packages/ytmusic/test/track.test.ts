import { describe, expect, it } from "vitest";
import {
  extractMusicVideoType,
  fallbackArtistsFromRuns,
  isMusicVideoRenderer,
  isMusicVideoType,
  mapInnertubeTrack,
  preferOfficialAudioTracks,
} from "../src/mappers/track";
import { mapInnertubeAlbumDetails } from "../src/mappers/collection";
import { getQueueItems, mapInnertubeRadioTrack } from "../src/mappers/queue";
import {
  mapInnertubeSearchResult,
  mapSearchResponse,
} from "../src/mappers/search";
import { fixture } from "./fixture";

const dot = { text: " • " };

function artistRun(name: string, browseId: string) {
  return {
    text: name,
    navigationEndpoint: {
      browseEndpoint: {
        browseId,
        browseEndpointContextSupportedConfigs: {
          browseEndpointContextMusicConfig: {
            pageType: "MUSIC_PAGE_TYPE_ARTIST",
          },
        },
      },
    },
  };
}

describe("fallbackArtistsFromRuns", () => {
  it("skips the result type label and uses the artist that follows it", () => {
    const runs = [
      { text: "Song" },
      dot,
      { text: "ROLDOZZZER" },
      dot,
      { text: "100 лет" },
      dot,
      { text: "2:43" },
    ];
    expect(fallbackArtistsFromRuns(runs)).toEqual([
      { id: null, name: "ROLDOZZZER" },
    ]);
  });

  it("splits several unlinked artists", () => {
    const runs = [
      { text: "Song" },
      dot,
      { text: "VILLIAN, madk1d & Aarne" },
      dot,
      { text: "2:07" },
    ];
    expect(fallbackArtistsFromRuns(runs).map((a) => a.name)).toEqual([
      "VILLIAN",
      "madk1d",
      "Aarne",
    ]);
  });

  it("keeps the real id of a linked artist next to an unlinked one", () => {
    const runs = [
      { text: "Song" },
      dot,
      artistRun("VILLIAN", "UC123"),
      { text: " & " },
      { text: "Aarne" },
      dot,
      { text: "2:07" },
    ];
    expect(fallbackArtistsFromRuns(runs)).toEqual([
      { id: "UC123", name: "VILLIAN" },
      { id: null, name: "Aarne" },
    ]);
  });

  it("reads a plain artist column without a label", () => {
    expect(fallbackArtistsFromRuns([{ text: "2hollis" }])).toEqual([
      { id: null, name: "2hollis" },
    ]);
  });

  it("never turns a duration or a lone label into an artist", () => {
    expect(
      fallbackArtistsFromRuns([{ text: "Song" }, dot, { text: "2:43" }])[0]!
        .name,
    ).toBe("Unknown Artist");
  });
});

describe("mapInnertubeTrack", () => {
  it("does not show the Song label as the artist of a search row", () => {
    const row = {
      musicResponsiveListItemRenderer: {
        flexColumns: [
          {
            musicResponsiveListItemFlexColumnRenderer: {
              text: {
                runs: [
                  {
                    text: "YOU",
                    navigationEndpoint: {
                      watchEndpoint: { videoId: "abc123" },
                    },
                  },
                ],
              },
            },
          },
          {
            musicResponsiveListItemFlexColumnRenderer: {
              text: {
                runs: [
                  { text: "Song" },
                  dot,
                  { text: "ROLDOZZZER" },
                  dot,
                  { text: "1:33" },
                ],
              },
            },
          },
        ],
      },
    };
    const track = mapInnertubeTrack(row);
    expect(track?.artists).toEqual([{ id: null, name: "ROLDOZZZER" }]);
    expect(track?.durationMs).toBe(93_000);
  });
});

function watchEndpoint(videoId: string, musicVideoType?: string) {
  return {
    watchEndpoint: {
      videoId,
      ...(musicVideoType
        ? {
            watchEndpointMusicSupportedConfigs: {
              watchEndpointMusicConfig: { musicVideoType },
            },
          }
        : {}),
    },
  };
}

function listRow(
  videoId: string,
  title: string,
  musicVideoType?: string,
  location: "title" | "overlay" | "onTap" | "navigation" = "title",
) {
  const endpoint = watchEndpoint(videoId, musicVideoType);
  return {
    musicResponsiveListItemRenderer: {
      playlistItemData: { videoId },
      flexColumns: [
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: {
              runs: [
                {
                  text: title,
                  ...(location === "title"
                    ? { navigationEndpoint: endpoint }
                    : {}),
                },
              ],
            },
          },
        },
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: {
              runs: [{ text: "Malcolm Todd" }, dot, { text: "3:12" }],
            },
          },
        },
      ],
      ...(location === "overlay"
        ? {
            overlay: {
              musicItemThumbnailOverlayRenderer: {
                content: {
                  musicPlayButtonRenderer: {
                    playNavigationEndpoint: endpoint,
                  },
                },
              },
            },
          }
        : {}),
      ...(location === "onTap" ? { onTap: endpoint } : {}),
      ...(location === "navigation" ? { navigationEndpoint: endpoint } : {}),
    },
  };
}

describe("musicVideoType detection", () => {
  it("classifies ATV as official audio and OMV/UGC as music videos", () => {
    expect(isMusicVideoType("MUSIC_VIDEO_TYPE_ATV")).toBe(false);
    expect(isMusicVideoType("MUSIC_VIDEO_TYPE_OMV")).toBe(true);
    expect(isMusicVideoType("MUSIC_VIDEO_TYPE_UGC")).toBe(true);
    expect(
      isMusicVideoType("MUSIC_VIDEO_TYPE_PODCAST_EPISODE"),
    ).toBeUndefined();
    expect(isMusicVideoType(undefined)).toBeUndefined();
  });

  it("extracts musicVideoType from title, overlay, onTap, and navigation endpoints", () => {
    const locations = ["title", "overlay", "onTap", "navigation"] as const;
    for (const loc of locations) {
      const omv = listRow(
        "omv12345678",
        "Roommates",
        "MUSIC_VIDEO_TYPE_OMV",
        loc,
      );
      expect(extractMusicVideoType(omv)).toBe("MUSIC_VIDEO_TYPE_OMV");
      expect(isMusicVideoRenderer(omv)).toBe(true);
      expect(mapInnertubeTrack(omv)?.isMusicVideo).toBe(true);

      const ugc = listRow(
        "ugc12345678",
        "Roommates",
        "MUSIC_VIDEO_TYPE_UGC",
        loc,
      );
      expect(isMusicVideoRenderer(ugc)).toBe(true);
      expect(mapInnertubeTrack(ugc)?.isMusicVideo).toBe(true);

      const atv = listRow(
        "atv12345678",
        "Roommates",
        "MUSIC_VIDEO_TYPE_ATV",
        loc,
      );
      expect(extractMusicVideoType(atv)).toBe("MUSIC_VIDEO_TYPE_ATV");
      expect(isMusicVideoRenderer(atv)).toBe(false);
      expect(mapInnertubeTrack(atv)?.isMusicVideo).toBe(false);
    }
  });

  it("omits isMusicVideo when the renderer has no musicVideoType", () => {
    const plain = listRow("pln12345678", "Roommates");
    expect(extractMusicVideoType(plain)).toBeUndefined();
    expect(isMusicVideoRenderer(plain)).toBe(false);
    const mapped = mapInnertubeTrack(plain);
    expect(mapped).not.toBeNull();
    expect("isMusicVideo" in mapped!).toBe(false);
  });

  it("detects music videos on card shelves and queue panel renderers", () => {
    const card = mapInnertubeSearchResult({
      musicCardShelfRenderer: {
        title: { runs: [{ text: "Roommates" }] },
        subtitle: {
          runs: [
            { text: "Video" },
            dot,
            { text: "Malcolm Todd" },
            dot,
            { text: "3:12" },
          ],
        },
        onTap: watchEndpoint("omvCard1234", "MUSIC_VIDEO_TYPE_OMV"),
      },
    });
    expect(card).toMatchObject({
      type: "track",
      id: "omvCard1234",
      isMusicVideo: true,
    });

    const queueItem = mapInnertubeRadioTrack({
      playlistPanelVideoRenderer: {
        videoId: "atvQueue123",
        title: { runs: [{ text: "Roommates" }] },
        longBylineText: { runs: [{ text: "Malcolm Todd" }] },
        lengthText: { runs: [{ text: "2:55" }] },
        navigationEndpoint: watchEndpoint(
          "atvQueue123",
          "MUSIC_VIDEO_TYPE_ATV",
        ),
      },
    });
    expect(queueItem?.isMusicVideo).toBe(false);
  });

  it("tags recorded InnerTube fixtures accurately", () => {
    const songs = mapSearchResponse(fixture("search-songs")).filter(
      (item) => item.type === "track",
    );
    expect(songs.length).toBeGreaterThan(0);
    expect(songs.every((song) => song.isMusicVideo === false)).toBe(true);

    const videos = mapSearchResponse(fixture("search-videos")).filter(
      (item) => item.type === "track",
    );
    expect(videos.length).toBeGreaterThan(0);
    expect(videos.every((video) => video.isMusicVideo === true)).toBe(true);

    const omvAlbum = mapInnertubeAlbumDetails(
      "MPREb_TH6Wut5eTMQ",
      fixture("album"),
    );
    expect(omvAlbum?.tracks.some((track) => track.isMusicVideo === true)).toBe(
      true,
    );

    const nextTracks = getQueueItems(fixture("next")).map(
      mapInnertubeRadioTrack,
    );
    expect(nextTracks[0]?.isMusicVideo).toBe(true);
  });
});

describe("preferOfficialAudioTracks", () => {
  it("filters out music videos when official audio tracks exist", () => {
    const items = [
      { type: "artist", id: "UC1", name: "Malcolm Todd" },
      { type: "track", id: "omv1", isMusicVideo: true },
      { type: "track", id: "atv1", isMusicVideo: false },
      { type: "track", id: "ugc1", isMusicVideo: true },
      { type: "track", id: "var1", audioVariant: "music-video" as const },
      { type: "album", id: "MPREb_1", title: "Sweet Boy" },
    ];
    expect(preferOfficialAudioTracks(items).map((item) => item.id)).toEqual([
      "UC1",
      "atv1",
      "MPREb_1",
    ]);
  });

  it("keeps video tracks when no official audio track exists", () => {
    const items = [
      { type: "artist", id: "UC1", name: "Indie" },
      { type: "track", id: "ugc1", isMusicVideo: true },
      { type: "track", id: "omv1", isMusicVideo: true },
    ];
    expect(preferOfficialAudioTracks(items).map((item) => item.id)).toEqual([
      "UC1",
      "ugc1",
      "omv1",
    ]);
  });

  it("works on plain track lists and preserves unflagged/premium-only tracks", () => {
    const tracks = [
      { id: "sc:1" },
      { id: "prem1", audioVariant: "premium-only" as const },
      { id: "omv1", isMusicVideo: true },
      { id: "atv1", isMusicVideo: false },
    ];
    expect(preferOfficialAudioTracks(tracks).map((t) => t.id)).toEqual([
      "sc:1",
      "prem1",
      "atv1",
    ]);
  });
});
