import { describe, expect, it } from "vitest";
import { findDeeplinkArg, parseDeeplink } from "./deeplink";

describe("parseDeeplink", () => {
  it("accepts real share targets", () => {
    expect(parseDeeplink("liner://artist?id=UCGtGpOIGHfRu1KYL9pi-mNQ")).toEqual(
      {
        type: "artist",
        id: "UCGtGpOIGHfRu1KYL9pi-mNQ",
      },
    );
    expect(parseDeeplink("liner://album?id=MPREb_xCxkOKReFZv")).toEqual({
      type: "album",
      id: "MPREb_xCxkOKReFZv",
    });
    expect(
      parseDeeplink("liner://playlist?id=VLPLD8jNKEyHYB2DHh5vXSI4USLFo29vzUYl"),
    ).toEqual({ type: "playlist", id: "VLPLD8jNKEyHYB2DHh5vXSI4USLFo29vzUYl" });
    expect(parseDeeplink("liner://track?id=RGdkabupfPI")).toEqual({
      type: "track",
      id: "RGdkabupfPI",
    });
  });

  it("accepts a profile by username and nothing else", () => {
    expect(parseDeeplink("liner://profile?id=vlad_01")).toEqual({
      type: "profile",
      id: "vlad_01",
    });
    expect(parseDeeplink("liner://profile?id=Vlad")).toBeNull();
    expect(parseDeeplink("liner://profile?id=ab")).toBeNull();
    expect(parseDeeplink("liner://profile?id=a%20b")).toBeNull();
    expect(parseDeeplink("liner://profile?id=../etc")).toBeNull();
    expect(parseDeeplink("liner://profile?id=vlad&id=nik")).toBeNull();
  });

  it("accepts soundcloud track ids", () => {
    expect(parseDeeplink("liner://track?id=sc%3A123456")).toEqual({
      type: "track",
      id: "sc:123456",
    });
    expect(parseDeeplink("liner://track?id=sc:0123")).toBeNull();
    expect(parseDeeplink("liner://track?id=sc:")).toBeNull();
    expect(parseDeeplink("liner://track?id=yt:RGdkabupfPI")).toBeNull();
  });

  it("accepts artist names used when a track has no channel id", () => {
    expect(parseDeeplink("liner://artist?id=LATIN%20MAFIA")).toEqual({
      type: "artist",
      id: "LATIN MAFIA",
    });
  });

  it("rejects smuggled urls", () => {
    expect(parseDeeplink("https://evil.com")).toBeNull();
    expect(parseDeeplink("javascript:alert(1)")).toBeNull();
    expect(parseDeeplink("liner://artist?id=LATIN%20MAFIA%0A")).toBeNull();
    expect(
      parseDeeplink("liner://artist?id=UCaaaaaaaaaaaaaaaaaaaaaa&x=1&y=2"),
    ).toEqual({
      type: "artist",
      id: "UCaaaaaaaaaaaaaaaaaaaaaa",
    });
    expect(
      parseDeeplink(
        "liner://artist?id=UCaaaaaaaaaaaaaaaaaaaaaa&id=UCbbbbbbbbbbbbbbbbbbbbbb",
      ),
    ).toBeNull();
    expect(parseDeeplink("liner://artist")).toBeNull();
    expect(parseDeeplink("liner://evil?id=RGdkabupfPI")).toBeNull();
    expect(parseDeeplink("liner://track?id=RGdkabupfPIextra")).toBeNull();
    expect(
      parseDeeplink("liner://artist?id=ABaaaaaaaaaaaaaaaaaaaaaa"),
    ).toBeNull();
    expect(parseDeeplink("liner://artist?id=UCaaa/../../../../etc")).toBeNull();
    expect(parseDeeplink("not a url")).toBeNull();
  });

  it("finds the deeplink arg anywhere in argv", () => {
    expect(
      findDeeplinkArg(["/usr/bin/liner", "liner://track?id=RGdkabupfPI"]),
    ).toBe("liner://track?id=RGdkabupfPI");
    expect(findDeeplinkArg(["/usr/bin/liner", "--no-sandbox"])).toBeUndefined();
  });
});

describe("room links", () => {
  it("accepts a room id and nothing else", () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";

    expect(parseDeeplink(`liner://room?id=${id}`)).toEqual({
      type: "room",
      id,
    });
    expect(parseDeeplink("liner://room?id=not-a-room")).toBeNull();
  });
});
