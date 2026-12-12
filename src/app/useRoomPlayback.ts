import { useEffect } from "react";
import { playerEngine } from "@/features/player";
import { createRoomSync, useRoomsStore } from "@/features/rooms";
import { getAuthSession } from "@/shared/api/auth-session";
import { realtimeClient } from "@/shared/realtime";
import type { Track } from "@/shared/types/track";
import { logger } from "@/shared/utils/logger";

const TICK_MS = 500;

const play = (track: Track, upcoming: Track[]) =>
  playerEngine.dispatch({
    type: "PLAY_REQUESTED",
    track,
    queue: [track, ...upcoming],
    context: null,
  });

export function useRoomPlayback(): void {
  useEffect(() => {
    const tick = createRoomSync({
      room: () => useRoomsStore.getState().room,
      userId: () => getAuthSession()?.user.id ?? null,
      local: () => {
        const { currentTrack, status, positionMs, queue, currentIndex } =
          playerEngine.getSnapshot();
        return {
          upcoming: currentIndex >= 0 ? queue.slice(currentIndex + 1) : [],
          track: currentTrack,
          playing: status === "playing",
          loading: status === "loading" || status === "error",
          positionMs,
        };
      },
      localTime: (serverTime) => realtimeClient.localTime(serverTime),
      now: () => Date.now(),
      request: (type, payload) => realtimeClient.request(type, payload),
      load: (track, upcoming) => {
        const { queue } = playerEngine.getSnapshot();
        const index = queue.findIndex((entry) => entry.id === track.id);
        if (index < 0) void play(track, upcoming);
        else
          void playerEngine.playTrack(
            queue[index]!,
            queue,
            undefined,
            undefined,
            index,
            true,
          );
      },
      cue: (track, upcoming, positionMs) => {
        play(track, upcoming);
        playerEngine.dispatch({ type: "PAUSE_REQUESTED" });
        playerEngine.dispatch({ type: "SEEK_COMMITTED", positionMs });
      },
      setUpcoming: (tracks) => playerEngine.setUpcoming(tracks),
      resume: () => playerEngine.dispatch({ type: "RESUME_REQUESTED" }),
      pause: () => playerEngine.dispatch({ type: "PAUSE_REQUESTED" }),
      seek: (positionMs) =>
        playerEngine.dispatch({ type: "SEEK_COMMITTED", positionMs }),
      onError: (error) => logger.warn("rooms", "playback sync failed", error),
    });
    const timer = setInterval(tick, TICK_MS);
    const offRoom = useRoomsStore.subscribe(tick);
    return () => {
      clearInterval(timer);
      offRoom();
    };
  }, []);
}
