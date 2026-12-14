import { describe, expect, it } from "vitest";
import type { WatchedListener } from "@/shared/realtime";
import type { FriendEntry } from "../model/types";
import { isFriendOnline } from "./presence";

const entry = (online?: boolean): FriendEntry => ({
  user: { id: "a" },
  since: "2026-01-01T00:00:00Z",
  online,
});

const watched = (
  status: WatchedListener["status"],
  online: boolean,
): WatchedListener => ({ status, online, nowPlaying: null, receivedAt: 0 });

describe("isFriendOnline", () => {
  it("uses the friends list until the watch answered", () => {
    expect(isFriendOnline(entry(true), undefined)).toBe(true);
    expect(isFriendOnline(entry(true), watched("loading", false))).toBe(true);
    expect(isFriendOnline(entry(true), watched("failed", false))).toBe(true);
    expect(isFriendOnline(entry(false), undefined)).toBe(false);
    expect(isFriendOnline(entry(undefined), undefined)).toBe(false);
  });

  it("follows the live watch once it is ready", () => {
    expect(isFriendOnline(entry(true), watched("ready", false))).toBe(false);
    expect(isFriendOnline(entry(false), watched("ready", true))).toBe(true);
  });
});
