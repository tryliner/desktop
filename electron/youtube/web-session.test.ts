import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  apiSid,
  isStatsPingUrl,
  parsePastedWebSession,
  sapisidHash,
} from "./web-session";

const COOKIE =
  "VISITOR_INFO1_LIVE=abc; SID=sid-value; SAPISID=sap/isid-value; __Secure-3PAPISID=third; PREF=f6=40000000";

describe("parsePastedWebSession", () => {
  it("takes a bare cookie header", () => {
    const pasted = parsePastedWebSession(COOKIE);
    expect(pasted.cookies).toContainEqual({
      name: "SAPISID",
      value: "sap/isid-value",
    });
    expect(pasted.cookies).toContainEqual({
      name: "PREF",
      value: "f6=40000000",
    });
    expect(pasted.authUser).toBeUndefined();
  });

  it("reads 'name: value' request headers with authuser and page id", () => {
    const pasted = parsePastedWebSession(
      [
        ":authority: music.youtube.com",
        "accept: */*",
        `cookie: ${COOKIE}`,
        "x-goog-authuser: 1",
        "x-goog-pageid: 1234567890123",
      ].join("\n"),
    );
    expect(apiSid(pasted.cookies)).toBe("sap/isid-value");
    expect(pasted.authUser).toBe("1");
    expect(pasted.pageId).toBe("1234567890123");
  });

  it("reads chrome's raw view with names and values on separate lines", () => {
    const pasted = parsePastedWebSession(
      ["accept:", "*/*", "cookie:", COOKIE, "x-goog-authuser:", "0"].join(
        "\r\n",
      ),
    );
    expect(apiSid(pasted.cookies)).toBe("sap/isid-value");
    expect(pasted.authUser).toBe("0");
  });

  it("refuses headers without youtube sign-in cookies", () => {
    expect(() => parsePastedWebSession("cookie: PREF=1; YSC=2")).toThrow(
      /No YouTube sign-in cookies/,
    );
  });
});

describe("sapisidHash", () => {
  it("hashes the time, cookie and origin like youtube's web clients", () => {
    const expected = createHash("sha1")
      .update("1700000000 sid https://music.youtube.com")
      .digest("hex");
    expect(
      sapisidHash("sid", "https://music.youtube.com", 1_700_000_000_999),
    ).toBe(`SAPISIDHASH 1700000000_${expected}`);
  });
});

describe("isStatsPingUrl", () => {
  it("allows only youtube stats endpoints over https", () => {
    expect(
      isStatsPingUrl("https://s.youtube.com/api/stats/playback?docid=x"),
    ).toBe(true);
    expect(
      isStatsPingUrl("https://music.youtube.com/api/stats/watchtime?docid=x"),
    ).toBe(true);
    expect(isStatsPingUrl("http://s.youtube.com/api/stats/playback")).toBe(
      false,
    );
    expect(isStatsPingUrl("https://s.youtube.com/youtubei/v1/like")).toBe(
      false,
    );
    expect(isStatsPingUrl("https://evil.example/api/stats/playback")).toBe(
      false,
    );
  });
});
