import { describe, expect, it, vi } from "vitest";
import { createNowPlayingStore } from "./nowPlayingStore";
import { RealtimeError, type RealtimeClient } from "./realtimeClient";
import type { NowPlaying } from "./protocol";

const song = (userId: string): NowPlaying => ({
  userId,
  track: {
    id: "abcdefghijk",
    title: "Song",
    artists: [{ name: "Artist" }],
    durationMs: 1000,
  },
  positionMs: 0,
  serverTime: 1,
  playing: true,
  updatedAt: 1,
});

function fakeClient(
  request: (type: string, payload: unknown) => Promise<unknown>,
) {
  const events = new Map<string, (payload: never) => void>();
  const opens: (() => void)[] = [];
  const client = {
    state: "open",
    request: vi.fn(request),
    on: (event: string, listener: (payload: never) => void) => {
      events.set(event, listener);
      return () => events.delete(event);
    },
    onOpen: (listener: () => void) => {
      opens.push(listener);
      return () => undefined;
    },
  };
  return {
    client: client as unknown as RealtimeClient,
    request: client.request,
    emit: (event: string, payload: unknown) =>
      events.get(event)?.(payload as never),
    reopen: () => opens.forEach((listener) => listener()),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("now playing store", () => {
  it("shows what a watched profile plays, then follows its changes", async () => {
    const fake = fakeClient(async () => ({
      userId: "u2",
      online: true,
      nowPlaying: null,
    }));
    const { store, watch } = createNowPlayingStore(fake.client);
    watch("u2");
    await flush();
    expect(store.getState().listeners.u2).toMatchObject({
      status: "ready",
      online: true,
    });

    fake.emit("np.changed", {
      userId: "u2",
      online: true,
      nowPlaying: song("u2"),
    });
    expect(store.getState().listeners.u2?.nowPlaying?.track.title).toBe("Song");
  });

  it("marks a hidden profile private and drops the state when access is revoked", async () => {
    const hidden = fakeClient(async () => {
      throw new RealtimeError("profile_private", "no");
    });
    const first = createNowPlayingStore(hidden.client);
    first.watch("u2");
    await flush();
    expect(first.store.getState().listeners.u2?.status).toBe("private");

    const open = fakeClient(async () => ({
      userId: "u3",
      online: true,
      nowPlaying: song("u3"),
    }));
    const second = createNowPlayingStore(open.client);
    second.watch("u3");
    await flush();
    open.emit("np.revoked", { userId: "u3" });
    expect(second.store.getState().listeners.u3).toMatchObject({
      status: "private",
      nowPlaying: null,
    });
  });

  it("watches a profile once for several viewers and unwatches with the last one", async () => {
    const fake = fakeClient(async () => ({
      userId: "u2",
      online: false,
      nowPlaying: null,
    }));
    const { store, watch } = createNowPlayingStore(fake.client);
    const a = watch("u2");
    const b = watch("u2");
    await flush();
    expect(
      fake.request.mock.calls.filter(([type]) => type === "np.watch"),
    ).toHaveLength(1);

    a();
    expect(
      fake.request.mock.calls.some(([type]) => type === "np.unwatch"),
    ).toBe(false);
    b();
    expect(fake.request).toHaveBeenCalledWith("np.unwatch", { userId: "u2" });
    expect(store.getState().listeners.u2).toBeUndefined();
  });

  it("asks again for every open profile after a reconnect", async () => {
    const fake = fakeClient(async () => ({
      userId: "u2",
      online: true,
      nowPlaying: null,
    }));
    const { watch } = createNowPlayingStore(fake.client);
    watch("u2");
    await flush();
    fake.reopen();
    await flush();
    expect(
      fake.request.mock.calls.filter(([type]) => type === "np.watch"),
    ).toHaveLength(2);
  });
});
