import { useCallback } from "react";
import { enterOrAsk } from "../store/roomSwitch";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomJoinOutcome } from "./useRoomJoinOutcome";
import { useSignedInUserId } from "./useSignedInUserId";

export function useRoomJoinLink() {
  const userId = useSignedInUserId();
  const report = useRoomJoinOutcome();
  return useCallback(
    (roomId: string) => {
      enterOrAsk(roomId, userId, () =>
        report(useRoomsStore.getState().joinByLink(roomId)),
      );
    },
    [report, userId],
  );
}
