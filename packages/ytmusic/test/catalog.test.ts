import { afterEach, describe, expect, it, vi } from "vitest";

const { resetClientVisitorData } = vi.hoisted(() => ({
  resetClientVisitorData: vi.fn(),
}));

import { createInnertubeRequest, createYouTubeMusic } from "../src";

// the catalog on the real transport; every test stubs the global fetch
const innertubeCatalog = createYouTubeMusic({
  request: createInnertubeRequest({
    visitorData: async () => "CgtVISITOR123",
    onSessionRejected: resetClientVisitorData,
  }),
});

const artistLink = (browseId: string) => ({
  browseEndpoint: {
    browseId,
    browseEndpointContextSupportedConfigs: {
      browseEndpointContextMusicConfig: { pageType: "MUSIC_PAGE_TYPE_ARTIST" },
    },
  },
});

function panelItem(videoId: string, title: string, selected = false) {
  return {
    playlistPanelVideoRenderer: {
      videoId,
      selected,
      title: { runs: [{ text: title }] },
      longBylineText: {
        runs: [
          { text: "The Weeknd", navigationEndpoint: artistLink("UCweeknd") },
          { text: " • " },
          { text: "2020" },
        ],
      },
      lengthText: { runs: [{ text: "3:20" }] },
    },
  };
}

function nextResponse(items: unknown[]) {
  return {
    contents: {
      singleColumnMusicWatchNextResultsRenderer: {
        tabbedRenderer: {
          watchNextTabbedResultsRenderer: {
            tabs: [
              {
                tabRenderer: {
                  content: {
                    musicQueueRenderer: {
                      content: { playlistPanelRenderer: { contents: items } },
                    },
                  },
                },
              },
            ],
          },
        },
      },
    },
  };
}

function songRow(videoId: string, title: string) {
  return {
    musicResponsiveListItemRenderer: {
      playlistItemData: { videoId },
      flexColumns: [
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: { runs: [{ text: title }] },
          },
        },
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: {
              runs: [
                {
                  text: "The Weeknd",
                  navigationEndpoint: artistLink("UCweeknd"),
                },
                { text: "3:20" },
              ],
            },
          },
        },
      ],
    },
  };
}

function searchResponse(rows: unknown[]) {
  return {
    contents: {
      tabbedSearchResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                sectionListRenderer: {
                  contents: [{ musicShelfRenderer: { contents: rows } }],
                },
              },
            },
          },
        ],
      },
    },
  };
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function bodyOf(call: unknown[]): Record<string, unknown> {
  const init = call[1] as RequestInit | undefined;
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("innertubeCatalog", () => {
  it("reads many tracks by id from music/get_queue, 50 per request, songs out of their wrapper", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_input, init) => {
        const { videoIds } = JSON.parse(String(init?.body)) as {
          videoIds: string[];
        };
        return json({
          queueDatas: videoIds.map((id, i) =>
            i === 0
              ? {
                  content: {
                    playlistPanelVideoWrapperRenderer: {
                      primaryRenderer: panelItem(id, `song ${id}`),
                    },
                  },
                }
              : { content: panelItem(id, `song ${id}`) },
          ),
        });
      });
    const ids = Array.from({ length: 51 }, (_, i) => `id${i}`);

    const tracks = await innertubeCatalog.getTracks([...ids, "id0"]);

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      "https://music.youtube.com/youtubei/v1/music/get_queue?prettyPrint=false",
    );
    expect(tracks.map((track) => track.id)).toEqual(ids);
    expect(tracks[0]).toMatchObject({
      title: "song id0",
      artists: [{ id: "UCweeknd", name: "The Weeknd" }],
      durationMs: 200_000,
    });
  });

  it("leaves out the tracks of a batch that failed", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("nope", { status: 500 }),
    );
    await expect(innertubeCatalog.getTracks(["a"])).resolves.toEqual([]);
  });

  it("builds radio from the RDAMVM queue and honours k", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        json(
          nextResponse([
            panelItem("aaaaaaaaaaa", "One"),
            panelItem("bbbbbbbbbbb", "Two"),
            panelItem("ccccccccccc", "Three"),
          ]),
        ),
      );
    const radio = await innertubeCatalog.getRadio("aaaaaaaaaaa", { k: 2 });

    expect(radio.items.map((item) => item.title)).toEqual(["One", "Two"]);
    expect(radio.items[0]).toMatchObject({
      artists: [{ id: "UCweeknd", name: "The Weeknd" }],
      durationMs: 200_000,
    });
    expect(bodyOf(fetchSpy.mock.calls[0])).toMatchObject({
      videoId: "aaaaaaaaaaa",
      playlistId: "RDAMVMaaaaaaaaaaa",
    });
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      "https://music.youtube.com/youtubei/v1/next?prettyPrint=false",
    );
  });

  it("resolves track details from the selected queue row", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json(
        nextResponse([
          panelItem("xxxxxxxxxxx", "Other"),
          panelItem("aaaaaaaaaaa", "Blinding Lights", true),
        ]),
      ),
    );
    const track = await innertubeCatalog.getTrack("aaaaaaaaaaa");
    expect(track).toMatchObject({
      id: "aaaaaaaaaaa",
      title: "Blinding Lights",
      releaseDate: "2020",
    });
  });

  it("ranks studio tracks that match the query first for track search", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const params = (JSON.parse(String(init?.body)) as { params?: string })
        .params;
      if (params?.startsWith("EgWKAQIIA")) {
        return json(
          searchResponse([
            songRow("unrelated01", "Save Your Tears"),
            songRow("blinding001", "Blinding Lights"),
          ]),
        );
      }
      return json(searchResponse([]));
    });
    const results = await innertubeCatalog.search(
      "weeknd blinding lights",
      "track",
    );
    expect(results.map((item) => item.id)).toEqual([
      "blinding001",
      "unrelated01",
    ]);
  });

  it("throws when every search request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("blocked", { status: 429 }),
    );
    await expect(innertubeCatalog.search("anything", "all")).rejects.toThrow(
      /HTTP 429/,
    );
  });

  it("lists every album and single from the discography pages, not just the carousels", async () => {
    const discography = (params: string) => ({
      browseId: "MPADUCweeknd",
      params,
      browseEndpointContextSupportedConfigs: {
        browseEndpointContextMusicConfig: {
          pageType: "MUSIC_PAGE_TYPE_ARTIST_DISCOGRAPHY",
        },
      },
    });
    const release = (id: string, title: string, kind: string) => ({
      musicTwoRowItemRenderer: {
        title: {
          runs: [
            {
              text: title,
              navigationEndpoint: {
                browseEndpoint: {
                  browseId: id,
                  browseEndpointContextSupportedConfigs: {
                    browseEndpointContextMusicConfig: {
                      pageType: "MUSIC_PAGE_TYPE_ALBUM",
                    },
                  },
                },
              },
            },
          ],
        },
        subtitle: { runs: [{ text: kind }, { text: " • " }, { text: "2020" }] },
      },
    });
    const carousel = (title: string, params: string, items: unknown[]) => ({
      musicCarouselShelfRenderer: {
        header: {
          musicCarouselShelfBasicHeaderRenderer: {
            title: {
              runs: [
                {
                  text: title,
                  navigationEndpoint: { browseEndpoint: discography(params) },
                },
              ],
            },
          },
        },
        contents: items,
      },
    });
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        if (body.browseId === "MPADUCweeknd" && body.params === "albums") {
          return json({
            contents: {
              gridRenderer: {
                items: [
                  release("MPREb_a1", "After Hours", "Album"),
                  release("MPREb_a2", "Starboy", "Album"),
                  release("MPREb_a3", "Trilogy", "Album"),
                ],
              },
            },
          });
        }
        if (body.browseId === "MPADUCweeknd") {
          return json({
            contents: {
              gridRenderer: {
                items: [
                  release("MPREb_s1", "Blinding Lights", "Single"),
                  release("MPREb_s2", "My Dear Melancholy,", "EP"),
                ],
              },
            },
          });
        }
        return json({
          header: {
            musicImmersiveHeaderRenderer: {
              title: { runs: [{ text: "The Weeknd" }] },
            },
          },
          contents: {
            rows: [
              songRow("aaaaaaaaaaa", "One"),
              carousel("Albums", "albums", [
                release("MPREb_a1", "After Hours", "Album"),
              ]),
              carousel("Singles & EPs", "singles", [
                release("MPREb_s1", "Blinding Lights", "Single"),
              ]),
            ],
          },
        });
      });
    const artist = await innertubeCatalog.getArtist("UCweeknd");
    expect(artist.albums.map((album) => album.title)).toEqual([
      "After Hours",
      "Starboy",
      "Trilogy",
    ]);
    expect(artist.singles.map((single) => single.releaseType)).toEqual([
      "single",
      "ep",
    ]);
    expect(
      fetchSpy.mock.calls.filter(
        (call) => bodyOf(call).browseId === "MPADUCweeknd",
      ),
    ).toHaveLength(2);
  });

  it("prefixes bare playlist ids with VL when browsing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json({
        header: {
          musicResponsiveHeaderRenderer: {
            title: { runs: [{ text: "Mix" }] },
          },
        },
        contents: { rows: [songRow("aaaaaaaaaaa", "One")] },
      }),
    );
    const playlist = await innertubeCatalog.getPlaylist("PLabc");
    expect(bodyOf(fetchSpy.mock.calls[0]).browseId).toBe("VLPLabc");
    expect(playlist).toMatchObject({
      id: "PLabc",
      title: "Mix",
      tracks: [{ id: "aaaaaaaaaaa" }],
    });
  });
});
