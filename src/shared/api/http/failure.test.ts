import { afterEach, describe, expect, it } from "vitest";
import { errorFromResponse, recordFetchFailure } from "./failure";
import { setRequestFailureSink, type RequestFailure } from "./failureSink";

function trace(path: string) {
  return { method: "GET", path, startTime: performance.now() };
}

function collect() {
  const seen: RequestFailure[] = [];
  setRequestFailureSink((failure) => seen.push(failure));
  return seen;
}

describe("request failure reporting", () => {
  afterEach(() => {
    setRequestFailureSink(null);
  });

  it("reports a network failure without the query string", () => {
    const seen = collect();
    recordFetchFailure(trace("/v1/me/library?limit=50"), { status: 0 });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      method: "GET",
      path: "/v1/me/library",
      status: 0,
    });
  });

  it("reports a 5xx answer with its error code", async () => {
    const seen = collect();
    const res = new Response(
      JSON.stringify({ message: "down", code: "UPSTREAM" }),
      { status: 503 },
    );
    const error = await errorFromResponse(trace("/v1/me/playlists"), res);
    expect(error.status).toBe(503);
    expect(seen).toEqual([
      expect.objectContaining({
        path: "/v1/me/playlists",
        status: 503,
        code: "UPSTREAM",
      }),
    ]);
  });

  it("ignores client errors and playback paths", async () => {
    const seen = collect();
    await errorFromResponse(
      trace("/v1/me/playlists"),
      new Response("{}", { status: 404 }),
    );
    recordFetchFailure(trace("/v1/tracks/abc/playback"), { status: 0 });
    recordFetchFailure(trace("/v1/tracks/abc/lyrics"), { status: 502 });
    expect(seen).toHaveLength(0);
  });

  it("does nothing while no sink is registered", () => {
    expect(() =>
      recordFetchFailure(trace("/v1/me/library"), { status: 0 }),
    ).not.toThrow();
  });
});
