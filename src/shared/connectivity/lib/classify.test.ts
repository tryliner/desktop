import { describe, expect, it } from "vitest";
import { classifyConnectionIssue, type ConnectionProbe } from "./classify";

const healthy: ConnectionProbe = {
  deviceOnline: true,
  api: { ok: true, status: 200, failure: null },
  internet: true,
  cloudflare: true,
  youtube: true,
  youtubeFailure: null,
  country: "DE",
  remoteStatus: null,
};

describe("classifyConnectionIssue", () => {
  it("returns null when everything is reachable", () => {
    expect(classifyConnectionIssue(healthy)).toBeNull();
  });

  it("Scenario 1: RF ISP blocks both Cloudflare/API and YouTube (ERR_CONNECTION_RESET / timeout)", () => {
    expect(
      classifyConnectionIssue({
        ...healthy,
        api: { ok: false, failure: "reset" },
        cloudflare: false,
        youtube: false,
        youtubeFailure: "reset",
        remoteStatus: { status: "operational" },
      }),
    ).toBe("isp_blocked_all");

    expect(
      classifyConnectionIssue({
        ...healthy,
        api: { ok: false, failure: "timeout" },
        cloudflare: false,
        youtube: false,
        youtubeFailure: "timeout",
        remoteStatus: { status: "operational" },
      }),
    ).toBe("isp_blocked_all");
  });

  it("Scenario 2: API works, but YouTube is blocked (reset or DNS)", () => {
    expect(
      classifyConnectionIssue({
        ...healthy,
        youtube: false,
        youtubeFailure: "reset",
      }),
    ).toBe("youtube_blocked");

    expect(
      classifyConnectionIssue({
        ...healthy,
        youtube: false,
        youtubeFailure: "dns",
      }),
    ).toBe("youtube_blocked");
  });

  it("Scenario 3: API partially degraded (status.json=degraded or recent failures while /health OK)", () => {
    expect(
      classifyConnectionIssue({
        ...healthy,
        remoteStatus: { status: "degraded" },
      }),
    ).toBe("api_degraded");

    expect(
      classifyConnectionIssue(healthy, { hasRecentApiFailures: true }),
    ).toBe("api_degraded");
  });

  it("Scenario 4: global API outage (status.json=outage even if /health=200, or 5xx)", () => {
    expect(
      classifyConnectionIssue({
        ...healthy,
        api: { ok: true, status: 200, failure: null },
        remoteStatus: { status: "outage" },
      }),
    ).toBe("api_outage");

    expect(
      classifyConnectionIssue({
        ...healthy,
        api: { ok: false, status: 503, failure: "failed" },
      }),
    ).toBe("api_outage");

    expect(
      classifyConnectionIssue({
        ...healthy,
        api: { ok: false, failure: "timeout" },
        cloudflare: true,
        youtube: true,
        remoteStatus: { status: "operational" },
      }),
    ).toBe("api_outage");
  });

  it("returns offline only when device is offline or neutral internet checks all fail", () => {
    expect(classifyConnectionIssue({ ...healthy, deviceOnline: false })).toBe(
      "offline",
    );
    expect(
      classifyConnectionIssue({
        ...healthy,
        api: { ok: false, failure: "failed" },
        internet: false,
        cloudflare: false,
        youtube: false,
      }),
    ).toBe("offline");
  });
});
