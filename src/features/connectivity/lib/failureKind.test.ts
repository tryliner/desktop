import { describe, expect, it } from "vitest";
import { isConnectivityFailure, isPlaybackPath } from "./failureKind";

describe("isConnectivityFailure", () => {
  it("treats network errors (status 0) and any 5xx as connectivity/server failures", () => {
    expect(isConnectivityFailure({ status: 0 })).toBe(true);
    expect(isConnectivityFailure({ status: 500 })).toBe(true);
    expect(isConnectivityFailure({ status: 502 })).toBe(true);
    expect(isConnectivityFailure({ status: 503 })).toBe(true);
    expect(isConnectivityFailure({ status: 504 })).toBe(true);
  });

  it("ignores 4xx client errors", () => {
    expect(isConnectivityFailure({ status: 400 })).toBe(false);
    expect(isConnectivityFailure({ status: 401 })).toBe(false);
    expect(isConnectivityFailure({ status: 403 })).toBe(false);
    expect(isConnectivityFailure({ status: 404 })).toBe(false);
    expect(isConnectivityFailure({ status: 429 })).toBe(false);
  });
});

describe("isPlaybackPath", () => {
  it("matches track playback and lyrics endpoints", () => {
    expect(isPlaybackPath("/v1/tracks/abc/playback")).toBe(true);
    expect(isPlaybackPath("/v1/tracks/abc/lyrics?foo=1")).toBe(true);
    expect(isPlaybackPath("/v1/me/likes")).toBe(false);
  });
});
