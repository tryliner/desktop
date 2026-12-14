import { describe, expect, it } from "vitest";
import {
  buildPlaybackPing,
  buildWatchtimePing,
  readPlaybackTracking,
} from "./playbackTracking";

const body = {
  playbackTracking: {
    videostatsPlaybackUrl: {
      baseUrl: "https://s.youtube.com/api/stats/playback?docid=abc&ei=xyz",
    },
    videostatsWatchtimeUrl: {
      baseUrl: "https://s.youtube.com/api/stats/watchtime?docid=abc&ei=xyz",
    },
  },
};
const client = { name: "WEB_REMIX", version: "1.2", cpn: "cpn0123456789abc" };

describe("readPlaybackTracking", () => {
  it("reads both stats urls", () => {
    expect(readPlaybackTracking(body)).toEqual({
      playbackUrl: body.playbackTracking.videostatsPlaybackUrl.baseUrl,
      watchtimeUrl: body.playbackTracking.videostatsWatchtimeUrl.baseUrl,
    });
  });

  it("is null when either url is missing", () => {
    expect(readPlaybackTracking({})).toBeNull();
    expect(
      readPlaybackTracking({
        playbackTracking: {
          videostatsPlaybackUrl: body.playbackTracking.videostatsPlaybackUrl,
        },
      }),
    ).toBeNull();
  });
});

describe("stats pings", () => {
  const tracking = readPlaybackTracking(body)!;

  it("keeps youtube's params and adds the client and cpn", () => {
    const url = new URL(buildPlaybackPing(tracking, client, 215.4));
    expect(url.pathname).toBe("/api/stats/playback");
    expect(url.searchParams.get("docid")).toBe("abc");
    expect(url.searchParams.get("ei")).toBe("xyz");
    expect(url.searchParams.get("ver")).toBe("2");
    expect(url.searchParams.get("c")).toBe("WEB_REMIX");
    expect(url.searchParams.get("cver")).toBe("1.2");
    expect(url.searchParams.get("cpn")).toBe(client.cpn);
    expect(url.searchParams.get("len")).toBe("215.4");
  });

  it("sends the watched segment and marks the last one final", () => {
    const url = new URL(
      buildWatchtimePing(tracking, client, {
        startSec: 10,
        endSec: 40.5,
        positionSec: 40.5,
        durationSec: 200,
        elapsedSec: 45,
        state: "paused",
        final: true,
      }),
    );
    expect(url.pathname).toBe("/api/stats/watchtime");
    expect(url.searchParams.get("st")).toBe("10");
    expect(url.searchParams.get("et")).toBe("40.5");
    expect(url.searchParams.get("cmt")).toBe("40.5");
    expect(url.searchParams.get("len")).toBe("200");
    expect(url.searchParams.get("rt")).toBe("45");
    expect(url.searchParams.get("state")).toBe("paused");
    expect(url.searchParams.get("final")).toBe("1");
  });
});
