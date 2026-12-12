import { useEffect } from "react";
import { useRoomsStore } from "../store/useRoomsStore";
import { useSignedInUserId } from "./useSignedInUserId";

export function useRoomJoined(onJoined: () => void): void {
  const userId = useSignedInUserId();

  useEffect(
    () =>
      useRoomsStore.subscribe(({ room }, previous) => {
        if (!room || room.id === previous.room?.id) return;
        if (room.hostId !== userId) onJoined();
      }),
    [userId, onJoined],
  );
}
