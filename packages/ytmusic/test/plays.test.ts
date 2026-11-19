import { describe, expect, it } from "vitest";
import { mapInnertubeArtistDetails } from "../src/mappers/artist";
import {
  mapInnertubeAlbumDetails,
  mapInnertubeBrowseTracks,
} from "../src/mappers/collection";
import { getQueueItems, mapInnertubeRadioTrack } from "../src/mappers/queue";
import { mapSearchResponse } from "../src/mappers/search";
import { parsePlayCount } from "../src/mappers/plays";
import { asArray, asRecord } from "../src/json";
import { fixture } from "./fixture";

const tracksOf = (items: { type: string; plays?: number }[]) =>
  items.filter((item) => item.type === "track");

describe("play counts", () => {
  it("reads the counts youtube music writes", () => {
    expect(parsePlayCount("1.6B plays")).toBe(1_600_000_000);
    expect(parsePlayCount("884M views")).toBe(884_000_000);
    expect(parsePlayCount("735K views")).toBe(735_000);
    expect(parsePlayCount("1,234 plays")).toBe(1234);
    expect(parsePlayCount("1 play")).toBe(1);
    expect(parsePlayCount("3.7 billion plays")).toBe(3_700_000_000);
    expect(parsePlayCount("54 million plays")).toBe(54_000_000);
    for (const text of [
      "The Weeknd",
      "2020",
      "3:20",
      "1.2M monthly audience",
      "Song",
    ]) {
      expect(parsePlayCount(text)).toBeUndefined();
    }
  });

  it("puts the plays on an artist's top songs and on the full songs list", () => {
    const artist = mapInnertubeArtistDetails(
      "UClYV6hHlupm_S_ObS1W-DYw",
      fixture("artist"),
    );
    expect(artist?.tracks.slice(0, 3).map((track) => track.plays)).toEqual([
      1_600_000_000, 3_400_000_000, 4_100_000_000,
    ]);
    const songs = mapInnertubeBrowseTracks(fixture("artist-songs"), [
      { id: "UClYV6hHlupm_S_ObS1W-DYw", name: "The Weeknd" },
    ]);
    expect(songs[0]?.plays).toBe(1_600_000_000);
    expect(songs.every((track) => typeof track.plays === "number")).toBe(true);
    // the count is never taken for an artist or an album
    for (const track of songs) {
      expect(
        track.artists.some((artist) => /plays|views/.test(artist.name)),
      ).toBe(false);
    }
  });

  it("puts the plays on album rows", () => {
    const album = mapInnertubeAlbumDetails(
      "MPREb_TH6Wut5eTMQ",
      fixture("album"),
    );
    expect(album?.tracks.slice(0, 2).map((track) => track.plays)).toEqual([
      54_000_000, 79_000_000,
    ]);
  });

  it("puts plays on song results and views on video results", () => {
    const songs = tracksOf(mapSearchResponse(fixture("search-songs")));
    expect(songs[0]?.plays).toBe(3_700_000_000);
    expect(songs[1]?.plays).toBe(124_000_000);
    const videos = tracksOf(mapSearchResponse(fixture("search-videos")));
    expect(videos.slice(0, 3).map((video) => video.plays)).toEqual([
      1_000_000_000, 735_000, 884_000_000,
    ]);
  });

  it("puts the views a queue row shows on radio tracks", () => {
    const rows = asArray(asRecord(fixture("get-queue"))?.queueDatas).map(
      (data) => asRecord(data)?.content,
    );
    expect(rows.map((row) => mapInnertubeRadioTrack(row)?.plays)).toEqual([
      1_000_000_000, 2_200_000_000, 884_000_000,
    ]);
    const next = getQueueItems(fixture("next")).map(mapInnertubeRadioTrack);
    expect(next[0]?.plays).toBe(1_000_000_000);
  });
});
