import { beforeEach, describe, expect, it, vi } from "vitest";
import { isYoutubeSignedIn } from "../auth/youtubeAuthSession";
import { postInnertube } from "../innertube/innertubeClient";
import { TV_ACCOUNT_PROFILE } from "../innertube/playbackProfiles";
import {
  fetchYoutubeAccountHomeFeed,
  flattenYoutubeHomeFeed,
  parseYoutubeHomeFeed,
} from "./accountHomeFeed";

vi.mock("../auth/youtubeAuthSession", () => ({ isYoutubeSignedIn: vi.fn() }));
vi.mock("../innertube/innertubeClient", () => ({ postInnertube: vi.fn() }));

const signedInMock = vi.mocked(isYoutubeSignedIn);
const postMock = vi.mocked(postInnertube);

const squareArt = "https://lh3.googleusercontent.com/cover=w226-h226-l90-rj";

const musicThumb = {
  musicThumbnailRenderer: {
    thumbnail: { thumbnails: [{ url: squareArt, width: 226, height: 226 }] },
  },
};

function browseNav(browseId: string, pageType: string) {
  return {
    browseEndpoint: {
      browseId,
      browseEndpointContextSupportedConfigs: {
        browseEndpointContextMusicConfig: { pageType },
      },
    },
  };
}

function watchNav(videoId: string, musicVideoType = "MUSIC_VIDEO_TYPE_ATV") {
  return {
    watchEndpoint: {
      videoId,
      watchEndpointMusicSupportedConfigs: {
        watchEndpointMusicConfig: { musicVideoType },
      },
    },
  };
}

function listTrack(
  videoId: string,
  title: string,
  artist: string,
  options: {
    videoType?: string;
    greyedOut?: boolean;
    explicit?: boolean;
    subtitlePrefix?: string;
  } = {},
) {
  const runs = [
    ...(options.subtitlePrefix
      ? [{ text: options.subtitlePrefix }, { text: " • " }]
      : []),
    {
      text: artist,
      navigationEndpoint: browseNav("UCartist1", "MUSIC_PAGE_TYPE_ARTIST"),
    },
    { text: " • " },
    { text: "3:42" },
  ];
  return {
    musicResponsiveListItemRenderer: {
      ...(options.greyedOut
        ? {
            musicItemRendererDisplayPolicy:
              "MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT",
          }
        : {}),
      thumbnail: musicThumb,
      ...(options.explicit
        ? {
            badges: [
              {
                musicInlineBadgeRenderer: {
                  icon: { iconType: "MUSIC_EXPLICIT_BADGE" },
                },
              },
            ],
          }
        : {}),
      flexColumns: [
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: {
              runs: [
                {
                  text: title,
                  navigationEndpoint: watchNav(videoId, options.videoType),
                },
              ],
            },
          },
        },
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: { runs },
          },
        },
      ],
    },
  };
}

function twoRowCard(
  title: string,
  navigationEndpoint: Record<string, unknown>,
  subtitleRuns: Record<string, unknown>[],
  options: { explicit?: boolean; greyedOut?: boolean } = {},
) {
  return {
    musicTwoRowItemRenderer: {
      ...(options.greyedOut
        ? {
            musicItemRendererDisplayPolicy:
              "MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT",
          }
        : {}),
      thumbnailRenderer: musicThumb,
      title: { runs: [{ text: title, navigationEndpoint }] },
      subtitle: { runs: subtitleRuns },
      navigationEndpoint,
      ...(options.explicit
        ? {
            subtitleBadges: [
              {
                musicInlineBadgeRenderer: {
                  icon: { iconType: "MUSIC_EXPLICIT_BADGE" },
                },
              },
            ],
          }
        : {}),
    },
  };
}

function tvLine(text: Record<string, unknown>) {
  return { lineRenderer: { items: [{ lineItemRenderer: { text } }] } };
}

beforeEach(() => {
  signedInMock.mockReset();
  postMock.mockReset();
});

describe("parseYoutubeHomeFeed", () => {
  it("parses tracks, albums, and playlists from carousel and music shelves", () => {
    const response = {
      contents: {
        singleColumnBrowseResultsRenderer: {
          tabs: [
            {
              tabRenderer: {
                content: {
                  sectionListRenderer: {
                    contents: [
                      {
                        musicCarouselShelfRenderer: {
                          header: {
                            musicCarouselShelfBasicHeaderRenderer: {
                              title: { runs: [{ text: "Quick picks" }] },
                            },
                          },
                          contents: [
                            listTrack("vid1", "Digital Love", "Daft Punk", {
                              explicit: true,
                            }),
                            listTrack("vid1", "Digital Love", "Daft Punk"),
                            twoRowCard(
                              "Discovery",
                              browseNav("MPREb_disc", "MUSIC_PAGE_TYPE_ALBUM"),
                              [
                                { text: "Album" },
                                { text: " • " },
                                {
                                  text: "Daft Punk",
                                  navigationEndpoint: browseNav(
                                    "UCdaft",
                                    "MUSIC_PAGE_TYPE_ARTIST",
                                  ),
                                },
                                { text: " • " },
                                { text: "2001" },
                              ],
                              { explicit: true },
                            ),
                            twoRowCard(
                              "Late Night Synth",
                              browseNav("VLPLxyz", "MUSIC_PAGE_TYPE_PLAYLIST"),
                              [
                                { text: "Playlist" },
                                { text: " • " },
                                { text: "YouTube Music" },
                              ],
                            ),
                            twoRowCard(
                              "Starlight",
                              watchNav("vid2", "MUSIC_VIDEO_TYPE_OMV"),
                              [
                                { text: "Video" },
                                { text: " • " },
                                { text: "Muse" },
                              ],
                            ),
                          ],
                        },
                      },
                      {
                        musicShelfRenderer: {
                          title: { runs: [{ text: "Listen again" }] },
                          contents: [listTrack("vid3", "Midnight City", "M83")],
                        },
                      },
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    };

    const shelves = parseYoutubeHomeFeed(response);
    expect(shelves).toHaveLength(2);
    expect(shelves[0].title).toBe("Quick picks");
    expect(shelves[0].items).toHaveLength(4);
    expect(shelves[0].items[0]).toMatchObject({
      type: "track",
      track: {
        id: "vid1",
        title: "Digital Love",
        artists: [{ id: "UCartist1", name: "Daft Punk" }],
        durationMs: 222000,
        explicit: true,
      },
    });
    expect(shelves[0].items[1]).toMatchObject({
      type: "album",
      id: "MPREb_disc",
      title: "Discovery",
      artists: [{ id: "UCdaft", name: "Daft Punk" }],
      year: 2001,
      explicit: true,
    });
    expect(shelves[0].items[2]).toMatchObject({
      type: "playlist",
      id: "PLxyz",
      title: "Late Night Synth",
      author: "YouTube Music",
    });
    expect(shelves[0].items[3]).toMatchObject({
      type: "track",
      track: {
        id: "vid2",
        title: "Starlight",
        artists: [{ id: null, name: "Muse" }],
      },
    });
    expect(shelves[1]).toMatchObject({
      title: "Listen again",
      items: [{ type: "track", track: { id: "vid3", title: "Midnight City" } }],
    });
  });

  it("parses TV shelfRenderer tiles into tracks, albums, and playlists", () => {
    const response = {
      contents: {
        sectionListRenderer: {
          contents: [
            {
              shelfRenderer: {
                headerRenderer: {
                  shelfHeaderRenderer: {
                    title: { simpleText: "Recommended for you" },
                  },
                },
                content: {
                  horizontalListRenderer: {
                    items: [
                      {
                        tileRenderer: {
                          contentType: "TILE_CONTENT_TYPE_VIDEO",
                          contentId: "tvVid1",
                          header: {
                            tileHeaderRenderer: {
                              thumbnail: {
                                thumbnails: [
                                  { url: squareArt, width: 226, height: 226 },
                                ],
                              },
                              thumbnailOverlays: [
                                {
                                  thumbnailOverlayTimeStatusRenderer: {
                                    text: { simpleText: "4:05" },
                                  },
                                },
                              ],
                            },
                          },
                          metadata: {
                            tileMetadataRenderer: {
                              title: { simpleText: "Resonance" },
                              lines: [tvLine({ simpleText: "HOME - Topic" })],
                            },
                          },
                        },
                      },
                      {
                        tileRenderer: {
                          contentType: "TILE_CONTENT_TYPE_PLAYLIST",
                          contentId: "albumFallback",
                          onSelectCommand: {
                            browseEndpoint: { browseId: "VLOLAK5uy_abc123" },
                          },
                          metadata: {
                            tileMetadataRenderer: {
                              title: { simpleText: "Odyssey" },
                              lines: [tvLine({ simpleText: "HOME" })],
                            },
                          },
                        },
                      },
                      {
                        tileRenderer: {
                          contentType: "TILE_CONTENT_TYPE_PLAYLIST",
                          contentId: "plFallback",
                          onSelectCommand: {
                            browseEndpoint: { browseId: "VLRDCLAK_mix1" },
                          },
                          metadata: {
                            tileMetadataRenderer: {
                              title: { simpleText: "Synthwave Mix" },
                              lines: [tvLine({ simpleText: "YouTube Music" })],
                            },
                          },
                        },
                      },
                      {
                        tileRenderer: {
                          contentType: "TILE_CONTENT_TYPE_CHANNEL",
                          contentId: "UCchan",
                          metadata: {
                            tileMetadataRenderer: {
                              title: { simpleText: "Some Artist" },
                            },
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    };

    const [shelf] = parseYoutubeHomeFeed(response);
    expect(shelf.title).toBe("Recommended for you");
    expect(shelf.items).toHaveLength(3);
    expect(shelf.items[0]).toMatchObject({
      type: "track",
      track: {
        id: "tvVid1",
        title: "Resonance",
        artists: [{ id: null, name: "HOME" }],
        durationMs: 245000,
      },
    });
    expect(shelf.items[1]).toMatchObject({
      type: "album",
      id: "OLAK5uy_abc123",
      title: "Odyssey",
      artists: [{ id: null, name: "HOME" }],
    });
    expect(shelf.items[2]).toMatchObject({
      type: "playlist",
      id: "RDCLAK_mix1",
      title: "Synthwave Mix",
      author: "YouTube Music",
    });
  });

  it("filters out non-music, unplayable, artist, and unfamiliar shelf items", () => {
    const response = {
      contents: [
        {
          musicTastebuilderShelfRenderer: {
            primaryText: { runs: [{ text: "Pick artists" }] },
          },
        },
        {
          musicDescriptionShelfRenderer: {
            description: { runs: [{ text: "Promo text" }] },
          },
        },
        {
          musicCarouselShelfRenderer: {
            header: {
              musicCarouselShelfBasicHeaderRenderer: {
                title: { runs: [{ text: "Mixed shelf" }] },
              },
            },
            contents: [
              listTrack("pod1", "Tech Podcast Ep 1", "Host", {
                videoType: "MUSIC_VIDEO_TYPE_PODCAST_EPISODE",
              }),
              listTrack("nonmusic1", "Audiobook Ch 1", "Narrator", {
                videoType: "MUSIC_VIDEO_TYPE_NON_MUSIC_AUDIO_TRACK",
              }),
              listTrack("epLabel", "Weekly Talk", "Show", {
                subtitlePrefix: "Episode",
              }),
              listTrack("grey1", "Upcoming Song", "Artist", {
                greyedOut: true,
              }),
              twoRowCard(
                "Podcast Show",
                browseNav(
                  "MPSP123",
                  "MUSIC_PAGE_TYPE_PODCAST_SHOW_DETAIL_PAGE",
                ),
                [{ text: "Podcast" }],
              ),
              twoRowCard(
                "Daft Punk",
                browseNav("UCdaft", "MUSIC_PAGE_TYPE_ARTIST"),
                [{ text: "Artist" }],
              ),
              twoRowCard(
                "Greyed Album",
                browseNav("MPREb_grey", "MUSIC_PAGE_TYPE_ALBUM"),
                [{ text: "Album" }],
                { greyedOut: true },
              ),
              twoRowCard(
                "Radio Seed",
                { watchPlaylistEndpoint: { playlistId: "RDAMVM123" } },
                [{ text: "Radio" }],
              ),
              { unknownItemRenderer: { foo: "bar" } },
              listTrack("ok1", "Keep This Song", "Justice"),
            ],
          },
        },
      ],
    };

    const shelves = parseYoutubeHomeFeed(response);
    expect(shelves).toHaveLength(1);
    expect(shelves[0].items).toHaveLength(1);
    expect(shelves[0].items[0]).toMatchObject({
      type: "track",
      track: { id: "ok1", title: "Keep This Song" },
    });
  });

  it("handles null, malformed inputs, and cross-shelf deduplication", () => {
    expect(parseYoutubeHomeFeed(null)).toEqual([]);
    expect(parseYoutubeHomeFeed(undefined)).toEqual([]);
    expect(parseYoutubeHomeFeed("bad")).toEqual([]);
    expect(parseYoutubeHomeFeed({})).toEqual([]);

    const flattened = flattenYoutubeHomeFeed(
      [
        {
          title: "One",
          items: [
            {
              type: "playlist",
              id: "PL1",
              title: "First",
            },
            {
              type: "album",
              id: "MPREb_1",
              title: "Second",
              artists: [],
            },
          ],
        },
        {
          title: "Two",
          items: [
            {
              type: "playlist",
              id: "PL1",
              title: "Duplicate",
            },
            {
              type: "playlist",
              id: "PL2",
              title: "Third",
            },
          ],
        },
      ],
      2,
    );

    expect(
      flattened.map((item) =>
        item.type === "track" ? item.track.id : item.id,
      ),
    ).toEqual(["PL1", "MPREb_1"]);
  });
});

describe("fetchYoutubeAccountHomeFeed", () => {
  it("returns an empty list without calling InnerTube when signed out", async () => {
    signedInMock.mockReturnValue(false);

    await expect(fetchYoutubeAccountHomeFeed()).resolves.toEqual([]);
    expect(postMock).not.toHaveBeenCalled();
  });

  it("browses FEmusic_home with the authenticated TV profile when signed in", async () => {
    signedInMock.mockReturnValue(true);
    postMock.mockResolvedValue({
      contents: [
        {
          musicShelfRenderer: {
            title: { runs: [{ text: "Quick picks" }] },
            contents: [listTrack("song42", "Genesis", "Justice")],
          },
        },
      ],
    });
    const controller = new AbortController();

    const shelves = await fetchYoutubeAccountHomeFeed(controller.signal);

    expect(postMock).toHaveBeenCalledWith(
      "browse",
      { browseId: "FEmusic_home" },
      { profile: TV_ACCOUNT_PROFILE, signal: controller.signal },
    );
    expect(shelves).toHaveLength(1);
    expect(shelves[0].items[0]).toMatchObject({
      type: "track",
      track: { id: "song42", title: "Genesis" },
    });
  });

  it("returns an empty list when the request fails", async () => {
    signedInMock.mockReturnValue(true);
    postMock.mockRejectedValue(new Error("network down"));

    await expect(fetchYoutubeAccountHomeFeed()).resolves.toEqual([]);
  });
});
