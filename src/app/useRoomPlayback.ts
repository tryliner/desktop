import { useEffect } from "react";
import { playerEngine } from "@/features/player";
import { createRoomSync, useRoomsStore } from "@/features/rooms";
import { getAuthSession } from "@/shared/api/auth-session";
import { realtimeClient } from "@/shared/realtime";
import { logger } from "@/shared/utils/logger";

const TICK_MS = 500;

export function useRoomPlayback(): void {
  useEffect(() => {
    const tick = createRoomSync({
      room: () => useRoomsStore.getState().room,
      userId: () => getAuthSession()?.user.id ?? null,
      local: () => {
        const { currentTrack, status, positionMs } = playerEngine.getSnapshot();
        return {
          track: currentTrack,
          playing: status === "playing",
          loading: status === "loading",
          positionMs,
        };
      },
      localTime: (serverTime) => realtimeClient.localTime(serverTime),
      now: () => Date.now(),
      request: (type, payload) => realtimeClient.request(type, payload),
      load: (track) =>
        playerEngine.dispatch({
          type: "PLAY_REQUESTED",
          track,
          queue: [track],
          context: null,
        }),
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
