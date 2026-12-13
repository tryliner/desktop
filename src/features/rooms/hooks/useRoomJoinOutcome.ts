import { useCallback } from "react";
import { useTranslation } from "@/languages";
import { RealtimeError } from "@/shared/realtime/realtimeClient";
import { showToast } from "@/shared/ui";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomFailure } from "./useRoomFailure";

const JOIN_MESSAGES: Record<string, string> = {
  not_friends: "player.room.join_not_friends",
  forbidden: "player.room.removed_from",
  room_not_found: "player.room.ended_by_host",
  not_found: "player.room.invite_gone",
};

export function useRoomJoinOutcome() {
  const { t } = useTranslation();
  const failed = useRoomFailure();
  return useCallback(
    (joining: Promise<void>) => {
      joining.then(
        () => {
          const room = useRoomsStore.getState().room;
          const host = room?.members.find(
            (member) => member.userId === room.hostId,
          );
          showToast(
            t("player.room.joined", { name: host?.displayName ?? "" }),
            "checkmark",
          );
        },
        (error: unknown) => {
          const key =
            error instanceof RealtimeError
              ? JOIN_MESSAGES[error.code]
              : undefined;
          if (key) showToast(t(key), "error");
          else failed(error);
        },
      );
    },
    [t, failed],
  );
}
