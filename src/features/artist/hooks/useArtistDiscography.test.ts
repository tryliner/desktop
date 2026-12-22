import { describe, expect, it } from "vitest";
import {
  countDiscographyByType,
  filterAndSortDiscography,
  type DiscographyReleaseItem,
} from "./useArtistDiscography";
import { mapDiscographyPage } from "@liner/ytmusic";

const sample: DiscographyReleaseItem[] = [
  {
    id: "alb-1",
    title: "Geogaddi",
    coverUrl: "",
    releaseType: "album",
    year: 2002,
    releaseDate: "2002",
    catalogOrder: 0,
  },
  {
    id: "ep-1",
    title: "In a Beautiful Place Out in the Country",
    coverUrl: "",
    releaseType: "ep",
    year: 2000,
    releaseDate: "2000",
    catalogOrder: 1,
  },
  {
    id: "alb-2",
    title: "Tomorrow's Harvest",
    coverUrl: "",
    releaseType: "album",
    year: 2013,
    releaseDate: "2013",
    catalogOrder: 2,
  },
  {
    id: "sgl-1",
    title: "Reach for the Dead",
    coverUrl: "",
    releaseType: "single",
    year: 2013,
    releaseDate: "2013",
    catalogOrder: 3,
  },
  {
    id: "sgl-2",
    title: "Aquarius",
    coverUrl: "",
    releaseType: "single",
    year: 1998,
    releaseDate: "1998",
    catalogOrder: 4,
  },
];

describe("Artist discography filtering, sorting, and pagination mapper", () => {
  it("counts releases accurately across all, album, ep, and single categories", () => {
    expect(countDiscographyByType(sample)).toEqual({
      all: 5,
      album: 2,
      ep: 1,
      single: 2,
    });
  });

  it("filters by release type and search query and sorts by release date", () => {
    const newest = filterAndSortDiscography(sample, "all", "newest");
    expect(newest.map((r) => r.id)).toEqual([
      "alb-2",
      "sgl-1",
      "alb-1",
      "ep-1",
      "sgl-2",
    ]);

    const oldest = filterAndSortDiscography(sample, "all", "oldest");
    expect(oldest.map((r) => r.id)).toEqual([
      "sgl-2",
      "ep-1",
      "alb-1",
      "sgl-1",
      "alb-2",
    ]);

    const epsOnly = filterAndSortDiscography(sample, "ep", "newest");
    expect(epsOnly.map((r) => r.id)).toEqual(["ep-1"]);

    const queried = filterAndSortDiscography(sample, "all", "title", "2013");
    expect(queried.map((r) => r.id)).toEqual(["sgl-1", "alb-2"]);
  });

  it("maps continuation pages (gridContinuation) and extracts next continuation token", () => {
    const continuationBody = {
      continuationContents: {
        gridContinuation: {
          items: [
            {
              musicTwoRowItemRenderer: {
                title: {
                  runs: [
                    {
                      text: "Campfire Headphase",
                      navigationEndpoint: {
                        browseEndpoint: {
                          browseId: "MPREb_abc123",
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
                subtitle: {
                  runs: [{ text: "EP" }, { text: " • " }, { text: "2005" }],
                },
              },
            },
          ],
          continuations: [
            {
              nextContinuationData: {
                continuation: "next-page-token-2",
              },
            },
          ],
        },
      },
    };

    const page = mapDiscographyPage(continuationBody, "singles");
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      id: "MPREb_abc123",
      title: "Campfire Headphase",
      releaseType: "ep",
      year: 2005,
    });
    expect(page.continuation).toBe("next-page-token-2");
  });
});
