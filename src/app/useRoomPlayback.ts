import { useEffect } from "react";
import { playerEngine } from "@/features/player";
import { createTranslatorSync, getStoredLocale } from "@/languages";
import { showToast } from "@/shared/ui";
import {
  createRoomSync,
  trackOfRef,
  trackRefOf,
  useRoomsStore,
} from "@/features/rooms";
import { getAuthSession } from "@/shared/api/auth-session";
import type { OwnQueue } from "@/shared/playback/engine/playerEngine";
import { playbackLink } from "@/shared/playback/link";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { realtimeClient } from "@/shared/realtime";
import { logger } from "@/shared/utils/logger";
import { createRoomSeat } from "./roomSeat";

const TICK_MS = 500;
const OWN_KEY = "liner_room_own_queue";

const isPlaying = () => {
  const { status } = playerEngine.getSnapshot();
  return status === "playing" || status === "loading";
};

const userId = () => getAuthSession()?.user.id ?? null;

function readOwn(): OwnQueue | null {
  try {
    return JSON.parse(localStorage.getItem(OWN_KEY) ?? "null") as OwnQueue;
  } catch {
    return null;
  }
}

function writeOwn(own: OwnQueue | null): void {
  try {
    if (own) localStorage.setItem(OWN_KEY, JSON.stringify(own));
    else localStorage.removeItem(OWN_KEY);
  } catch (error) {
    logger.warn("rooms", "own queue was not kept", error);
  }
}

export function useRoomPlayback(): void {
  useEffect(() => {
    const seat = createRoomSeat({
      room: () => useRoomsStore.getState().room,
      enteredHere: () => useRoomsStore.getState().enteredHere,
      userId,
      role: () => playbackLink.view.role,
      farPlaying: () => !!playbackLink.view.session?.playing,
      playing: isPlaying,
      resume: () => playerEngine.resume("room"),
      moveHere: () => {
        const { self } = playbackLink.view;
        if (self) void playbackLink.transfer(self);
      },
      takeQueue: () => playerEngine.takeQueue(),
      restoreQueue: (own) => playerEngine.restoreQueue(own),
      stop: () => playerEngine.pause("room"),
      quietRepeat: () => usePlayerStore.setState({ repeat: "off" }),
      mute: (id, muted) => {
        useRoomsStore
          .getState()
          .setMuted(id, muted)
          .catch((error) => logger.warn("rooms", "mute failed", error));
      },
      show: (next) => {
        const { room } = usePlayerStore.getState();
        if (JSON.stringify(room) !== JSON.stringify(next))
          usePlayerStore.setState({ room: next });
        playerEngine.setTransportLocked(!!next && !next.control);
      },
      tick: () => tick(),
      readOwn,
      writeOwn,
    });

    let start: ReturnType<typeof setTimeout> | undefined;
    const tick = createRoomSync({
      room: () => useRoomsStore.getState().room,
      userId,
      mode: seat.mode,
      local: () => {
        const { currentTrack, status, queue, currentIndex, durationMs } =
          playerEngine.getSnapshot();
        return {
          upcoming: currentIndex >= 0 ? queue.slice(currentIndex + 1) : [],
          track: currentTrack,
          durationMs: durationMs || currentTrack?.durationMs || 0,
          playing: status === "playing",
          loading: status === "loading",
          failed: status === "error",
          ...playerEngine.getRoomClock(),
        };
      },
      refOf: trackRefOf,
      trackOf: trackOfRef,
      localTime: (serverTime) => realtimeClient.localTime(serverTime),
      now: () => Date.now(),
      request: (type, payload) => realtimeClient.request(type, payload),
      load: (track, upcoming, positionMs, controls) =>
        playerEngine.followRoom(track, upcoming, positionMs, controls),
      show: (track, upcoming, positionMs) =>
        playerEngine.showRoom(track, upcoming, positionMs),
      setUpcoming: (tracks) => playerEngine.setUpcoming(tracks),
      lock: (locked) => playerEngine.setQueueLocked(locked),
      resume: () => playerEngine.resume("room"),
      pause: () => playerEngine.pause("room"),
      seek: (positionMs) => playerEngine.seek(positionMs, false, "room"),
      correctRate: (factor) => playerEngine.setRoomRateCorrection(factor),
      later: (delayMs) => {
        clearTimeout(start);
        start = setTimeout(tick, delayMs);
      },
      alone: () =>
        showToast(
          createTranslatorSync(getStoredLocale())("player.room.alone"),
          "info",
        ),
      onError: (error) => logger.warn("rooms", "playback sync failed", error),
    });

    playerEngine.setRoom(seat);
    seat.roomChanged();
    const timer = setInterval(tick, TICK_MS);
    const offRoom = useRoomsStore.subscribe((state, before) => {
      if (
        state.room !== before.room ||
        state.enteredHere !== before.enteredHere
      )
        seat.roomChanged();
    });
    const offLink = playbackLink.subscribe(seat.roleChanged);
    return () => {
      clearInterval(timer);
      clearTimeout(start);
      offRoom();
      offLink();
      playerEngine.setRoom(null);
      playerEngine.setRoomRateCorrection(1);
      playerEngine.setTransportLocked(false);
      usePlayerStore.setState({ room: null });
    };
  }, []);
}
