// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { notifyManager } from "@tanstack/react-query";

const auth = vi.hoisted(() => ({
  session: null as null | { accessToken: string; user: { id: string } },
  listeners: new Set<() => void>(),
}));

const likes = vi.hoisted(() => new Map<string, string[]>());

vi.mock("@/shared/api/auth-session", () => ({
  getAuthSession: () => auth.session,
  subscribeAuthSession: (listener: () => void) => {
    auth.listeners.add(listener);
    return () => auth.listeners.delete(listener);
  },
}));

vi.mock("@/shared/api", () => ({
  api: {
    listLikedTracks: vi.fn(async () => ({
      items: (likes.get(auth.session?.user.id ?? "") ?? []).map((id) => ({
        track: { id },
        likedAt: "2026-12-09",
      })),
      nextCursor: null,
    })),
  },
  toClientTrack: (track: { id: string }) => ({
    id: track.id,
    title: "",
    artists: "",
    coverUrl: "",
    durationMs: 0,
    playCount: 0,
  }),
}));

import { api } from "@/shared/api";
import { refreshLibrary } from "@/shared/cache/libraryCache";
import {
  isTrackLikedNow,
  likedTracksSnapshot,
  loadLikedTracks,
} from "@/shared/library/useLikedTracks";

notifyManager.setScheduler((callback) => callback());

const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

function signIn(id: string, accessToken = "token") {
  auth.session = { accessToken, user: { id } };
  auth.listeners.forEach((listener) => listener());
}

function signOut() {
  auth.session = null;
  auth.listeners.forEach((listener) => listener());
}

describe("liked tracks across sessions", () => {
  beforeEach(async () => {
    likes.clear();
    likes.set("u1", ["one"]);
    likes.set("u2", ["two"]);
    signOut();
    await flush();
    vi.mocked(api.listLikedTracks).mockClear();
  });

  it("forgets the likes when the session ends", async () => {
    signIn("u1");
    await flush();
    expect(isTrackLikedNow("one")).toBe(true);

    signOut();
    await flush();
    expect(isTrackLikedNow("one")).toBe(false);
    expect(likedTracksSnapshot()).toEqual({ tracks: [], fromServer: false });
  });

  it("loads the new account's likes after a switch", async () => {
    signIn("u1");
    await flush();
    signIn("u2");
    await flush();
    expect(isTrackLikedNow("one")).toBe(false);
    expect(isTrackLikedNow("two")).toBe(true);
  });

  it("does not read the likes again on a token refresh", async () => {
    signIn("u1");
    await flush();
    const calls = vi.mocked(api.listLikedTracks).mock.calls.length;
    signIn("u1", "refreshed");
    await flush();
    expect(vi.mocked(api.listLikedTracks).mock.calls.length).toBe(calls);
  });

  it("reads the likes again when the library is refreshed", async () => {
    signIn("u1");
    await loadLikedTracks();
    likes.set("u1", ["one", "later"]);
    refreshLibrary();
    await flush();
    expect(isTrackLikedNow("later")).toBe(true);
  });
});
