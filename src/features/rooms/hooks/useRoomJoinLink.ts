import { useCallback } from "react";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomJoinOutcome } from "./useRoomJoinOutcome";

export function useRoomJoinLink() {
  const report = useRoomJoinOutcome();
  return useCallback(
    (roomId: string) => {
      report(useRoomsStore.getState().joinByLink(roomId));
    },
    [report],
  );
}
