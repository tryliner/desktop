import { useEffect } from "react";
import type { WatchedListener } from "./nowPlayingStore";
import { nowPlaying } from "./realtime";

/**
 * What a user is listening to, live, while the component is mounted: the profile modal asks for
 * the profile it shows. `undefined` until the socket answered (or for no user).
 */
export function useNowPlaying(userId: string | undefined | null) {
  useEffect(() => {
    if (!userId) return;
    return nowPlaying.watch(userId);
  }, [userId]);

  return nowPlaying.store((state): WatchedListener | undefined =>
    userId ? state.listeners[userId] : undefined,
  );
}
