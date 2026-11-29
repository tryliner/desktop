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

// a watch the server did not answer (timeout, a full watch list) is asked again after these
const RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000];

const UNKNOWN: Omit<WatchedListener, "receivedAt" | "status"> = {
  online: false,
  nowPlaying: null,
};

/**
 * The profiles this desktop is watching over the socket. A profile opened twice is watched once;
 * the last viewer to close it sends `np.unwatch`. After a reconnect every watch is asked again; a
 * watch that failed is asked again with a backoff, and while the socket is down every watch is
 * `loading` again (what the server said before may be stale): neither shows as offline.
 */
export function createNowPlayingStore(client: RealtimeClient) {
  const store = create<NowPlayingStoreState>()(() => ({ listeners: {} }));
  const viewers = new Map<string, number>();
  const retries = new Map<
    string,
    { attempt: number; timer: ReturnType<typeof setTimeout> | null }
  >();

  const put = (userId: string, next: Omit<WatchedListener, "receivedAt">) =>
    store.setState((state) => ({
      listeners: {
        ...state.listeners,
        [userId]: { ...next, receivedAt: Date.now() },
      },
    }));

  const stopRetry = (userId: string) => {
    const retry = retries.get(userId);
    if (retry?.timer) clearTimeout(retry.timer);
    retries.delete(userId);
  };

  const retryLater = (userId: string) => {
    const retry = retries.get(userId) ?? { attempt: 0, timer: null };
    if (retry.timer) clearTimeout(retry.timer);
    const delay =
      RETRY_DELAYS_MS[Math.min(retry.attempt, RETRY_DELAYS_MS.length - 1)];
    retry.attempt += 1;
    retry.timer = setTimeout(() => {
      retry.timer = null;
      // a closed socket asks again by itself when it opens
      if (viewers.has(userId) && client.state === "open") void ask(userId);
    }, delay);
    retries.set(userId, retry);
  };

  const ask = async (userId: string) => {
    try {
      const answer = await client.request("np.watch", { userId });
      if (!viewers.has(userId)) return;
      stopRetry(userId);
      put(userId, {
        status: "ready",
        online: answer.online,
        nowPlaying: answer.nowPlaying,
      });
    } catch (error) {
      if (!viewers.has(userId)) return;
      if (error instanceof RealtimeError && error.code === "profile_private") {
        stopRetry(userId);
        put(userId, { status: "private", ...UNKNOWN });
        return;
      }
      put(userId, { status: "failed", ...UNKNOWN });
      // the socket closed under the request: its reopen asks again
      if (!(error instanceof RealtimeError && error.code === "closed")) {
        retryLater(userId);
      }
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
    for (const userId of viewers.keys()) {
      stopRetry(userId);
      void ask(userId);
    }
  });
  client.onState((state) => {
    if (state === "open") return;
    for (const userId of viewers.keys()) {
      if (store.getState().listeners[userId]?.status !== "loading") {
        put(userId, { status: "loading", ...UNKNOWN });
      }
    }
  });

  return {
    store,
    /** Starts watching a profile; the returned function ends this viewer's watch. */
    watch(userId: string): () => void {
      const count = viewers.get(userId) ?? 0;
      viewers.set(userId, count + 1);
      if (count === 0) {
        put(userId, { status: "loading", ...UNKNOWN });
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
        stopRetry(userId);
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
