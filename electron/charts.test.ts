import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearCountryChartCache,
  extractKworbChartDate,
  fetchCountryChart,
  isKworbHtmlFresh,
  parseAppleMarketingToolsRss,
  parseDeezerChart,
  parseItunesRss,
  parseKworbSpotifyDailyHtml,
} from "./charts";

const SAMPLE_KWORB_US_HTML = `
<html>
  <body>
    <span class="pagetitle">Spotify Daily Chart - United States - 2026/11/21 | </span>
    <table>
      <tbody>
        <tr>
          <td class="np">1</td>
          <td class="np">=</td>
          <td class="text mp"><div><a href="../artist/1.html">Ella Langley</a> - <a href="../track/1.html">Choosin&#39; Texas</a></div></td>
          <td>401</td>
        </tr>
        <tr>
          <td class="np">2</td>
          <td class="np">+8</td>
          <td class="text mp"><div><a href="../artist/2.html">Mariah Carey</a> - <a href="../track/2.html">All I Want for Christmas Is You</a></div></td>
          <td>621</td>
        </tr>
        <tr>
          <td class="np">3</td>
          <td class="np">NEW</td>
          <td class="text mp"><div><a href="../artist/3.html">Drake</a> - <a href="../track/3.html">Midnight &amp; Gold</a> (w/ <a href="../artist/4.html">SZA</a>)</div></td>
          <td>1</td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
`;

const SAMPLE_STALE_KWORB_RU_HTML = `
<html>
  <body>
    <span class="pagetitle">Spotify Daily Chart - Russia - 2022/04/07 | </span>
    <table>
      <tbody>
        <tr>
          <td class="np">1</td>
          <td class="np">=</td>
          <td class="text mp"><div><a href="../artist/1.html">Old Artist</a> - <a href="../track/1.html">Old Song</a></div></td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
`;

function buildKworbRowsHtml(
  dateStr: string,
  count: number,
  prefix: string,
): string {
  const rows = Array.from({ length: count }, (_, i) => {
    const rank = i + 1;
    const move = rank === 25 ? "NEW" : rank === 30 ? "+45" : "=";
    return `<tr><td class="np">${rank}</td><td class="np">${move}</td><td class="text mp"><div><a href="../artist/${rank}.html">${prefix} Artist ${rank}</a> - <a href="../track/${rank}.html">${prefix} Song ${rank}</a></div></td></tr>`;
  }).join("\n");
  return `<html><body><span class="pagetitle">Spotify Daily Chart - Test - ${dateStr} | </span><table><tbody>${rows}</tbody></table></body></html>`;
}

describe("electron/charts", () => {
  afterEach(() => {
    clearCountryChartCache();
  });

  it("parses Kworb Spotify daily HTML with entity decoding and featured artists", () => {
    const entries = parseKworbSpotifyDailyHtml(SAMPLE_KWORB_US_HTML);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({
      rank: 1,
      artist: "Ella Langley",
      title: "Choosin' Texas",
      artists: ["Ella Langley"],
    });
    expect(entries[2]).toMatchObject({
      rank: 3,
      artist: "Drake",
      title: "Midnight & Gold",
      artists: ["Drake", "SZA"],
    });
  });

  it("ranks NEW and big positive movers first for viral charts", () => {
    const html = buildKworbRowsHtml("2026/11/21", 40, "Global");
    const viral = parseKworbSpotifyDailyHtml(html, {
      limit: 10,
      viralOnly: true,
    });
    expect(viral.length).toBeGreaterThan(0);
    expect(viral[0].title).toBe("Global Song 25"); // NEW entry ranks #1
    expect(viral[1].title).toBe("Global Song 30"); // +45 jump ranks #2
  });

  it("detects stale Kworb pages from discontinued regions", () => {
    const nowMs = Date.UTC(2026, 10, 23);
    expect(extractKworbChartDate(SAMPLE_KWORB_US_HTML)?.toISOString()).toBe(
      "2026-11-21T00:00:00.000Z",
    );
    expect(isKworbHtmlFresh(SAMPLE_KWORB_US_HTML, nowMs)).toBe(true);
    expect(isKworbHtmlFresh(SAMPLE_STALE_KWORB_RU_HTML, nowMs)).toBe(false);
  });

  it("parses Apple Marketing Tools RSS, iTunes RSS, and Deezer chart payloads", () => {
    const apple = parseAppleMarketingToolsRss({
      feed: {
        results: [
          { name: "Song A", artistName: "Artist A" },
          { name: "Song B", artistName: "Artist B & Artist C" },
        ],
      },
    });
    expect(apple).toHaveLength(2);
    expect(apple[1].artists).toEqual(["Artist B", "Artist C"]);

    const itunes = parseItunesRss({
      feed: {
        entry: [
          {
            "im:name": { label: "Track One" },
            "im:artist": { label: "Singer One" },
          },
        ],
      },
    });
    expect(itunes).toEqual([
      {
        rank: 1,
        title: "Track One",
        artist: "Singer One",
        artists: ["Singer One"],
        source: "itunes-rss",
      },
    ]);

    const deezer = parseDeezerChart({
      data: [{ title: "Hit Track", artist: { name: "Hit Artist" } }],
    });
    expect(deezer[0]).toMatchObject({
      rank: 1,
      title: "Hit Track",
      artist: "Hit Artist",
      source: "deezer-chart",
    });
  });

  it("fetches fresh country charts from Kworb and caches results per country", async () => {
    const nowMs = Date.UTC(2026, 10, 23);
    const usHtml = buildKworbRowsHtml("2026/11/21", 55, "USA");
    const fetchMock = vi.fn(async (url: string | URL) => {
      expect(String(url)).toBe(
        "https://kworb.net/spotify/country/us_daily.html",
      );
      return new Response(usHtml, { status: 200 });
    }) as unknown as typeof fetch;

    const first = await fetchCountryChart("US", {
      fetchImpl: fetchMock,
      nowMs,
    });
    const second = await fetchCountryChart("US", {
      fetchImpl: fetchMock,
      nowMs,
    });

    expect(first?.source).toBe("kworb-spotify-daily");
    expect(first?.entries).toHaveLength(50);
    expect(first?.entries[0].title).toBe("USA Song 1");
    expect(second?.entries[0].title).toBe("USA Song 1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to Apple / iTunes RSS when Kworb is stale or unavailable", async () => {
    const nowMs = Date.UTC(2026, 10, 23);
    const fetchMock = vi.fn(async (url: string | URL) => {
      const str = String(url);
      if (str.includes("kworb.net")) {
        return new Response(SAMPLE_STALE_KWORB_RU_HTML, { status: 200 });
      }
      if (str.includes("rss.marketingtools.apple.com")) {
        return new Response("timeout", { status: 504 });
      }
      if (str.includes("itunes.apple.com/ru/rss/topsongs")) {
        return new Response(
          JSON.stringify({
            feed: {
              entry: Array.from({ length: 20 }, (_, i) => ({
                "im:name": { label: `RU Hit ${i + 1}` },
                "im:artist": { label: `RU Artist ${i + 1}` },
              })),
            },
          }),
          { status: 200 },
        );
      }
      return new Response("", { status: 404 });
    }) as unknown as typeof fetch;

    const result = await fetchCountryChart("RU", {
      fetchImpl: fetchMock,
      nowMs,
    });
    expect(result?.source).toBe("itunes-rss");
    expect(result?.entries).toHaveLength(20);
    expect(result?.entries[0].title).toBe("RU Hit 1");
  });

  it("rejects invalid country codes", async () => {
    expect(await fetchCountryChart("../etc")).toBeNull();
    expect(await fetchCountryChart("USA")).toBeNull();
  });
});
