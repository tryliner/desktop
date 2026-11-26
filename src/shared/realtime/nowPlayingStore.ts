import { create } from "zustand";
import type { RealtimeClient } from "./realtimeClient";
import { RealtimeError } from "./realtimeClient";
import type { NowPlaying } from "./protocol";

/**
 * What the profile of one user shows right now.
 * `private`: the owner hides their activity (or the profile) from this viewer.
 */
export interface WatchedListener {
  status: "loading" | "ready" | "private" | "failed";
  online: boolean;
  nowPlaying: NowPlaying | null;
  /** local time the state arrived: the progress of a playing track counts on from here */
  receivedAt: number;
}

export interface NowPlayingStoreState {
  listeners: Record<string, WatchedListener>;
}

/**
 * The profiles this desktop is watching over the socket. A profile opened twice is watched once;
 * the last viewer to close it sends `np.unwatch`. After a reconnect every watch is asked again.
 */
export function createNowPlayingStore(client: RealtimeClient) {
  const store = create<NowPlayingStoreState>()(() => ({ listeners: {} }));
  const viewers = new Map<string, number>();

  const put = (userId: string, next: Omit<WatchedListener, "receivedAt">) =>
    store.setState((state) => ({
      listeners: {
        ...state.listeners,
        [userId]: { ...next, receivedAt: Date.now() },
      },
    }));

  const ask = async (userId: string) => {
    try {
      const answer = await client.request("np.watch", { userId });
      if (!viewers.has(userId)) return;
      put(userId, {
        status: "ready",
        online: answer.online,
        nowPlaying: answer.nowPlaying,
      });
    } catch (error) {
      if (!viewers.has(userId)) return;
      const hidden =
        error instanceof RealtimeError && error.code === "profile_private";
      put(userId, {
        status: hidden ? "private" : "failed",
        online: false,
        nowPlaying: null,
      });
    }
  };

  client.on("np.changed", (event) => {
    if (!viewers.has(event.userId)) return;
    put(event.userId, {
      status: "ready",
      online: event.online,
      nowPlaying: event.nowPlaying,
    });
  });
  client.on("np.revoked", (event) => {
    if (!viewers.has(event.userId)) return;
    put(event.userId, { status: "private", online: false, nowPlaying: null });
  });
  client.onOpen(() => {
    for (const userId of viewers.keys()) void ask(userId);
  });

  return {
    store,
    /** Starts watching a profile; the returned function ends this viewer's watch. */
    watch(userId: string): () => void {
      const count = viewers.get(userId) ?? 0;
      viewers.set(userId, count + 1);
      if (count === 0) {
        put(userId, { status: "loading", online: false, nowPlaying: null });
        if (client.state === "open") void ask(userId);
      }
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const left = (viewers.get(userId) ?? 1) - 1;
        if (left > 0) {
          viewers.set(userId, left);
          return;
        }
        viewers.delete(userId);
        store.setState((state) => {
          const { [userId]: _gone, ...rest } = state.listeners;
          return { listeners: rest };
        });
        if (client.state === "open") {
          client.request("np.unwatch", { userId }).catch(() => {
            // the server drops every watch with the connection
          });
        }
      };
    },
  };
}
