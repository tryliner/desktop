import { useCallback } from "react";
import { useTranslation } from "@/languages";
import { RealtimeError } from "@/shared/realtime/realtimeClient";
import { showToast } from "@/shared/ui";

const MESSAGES: Record<string, string> = {
  closed: "player.room.error_offline",
  timeout: "player.room.error_offline",
  unknown_type: "player.room.error_unavailable",
  already_in_room: "player.room.error_already",
  room_full: "player.room.error_full",
  not_friends: "player.room.error_not_friends",
  forbidden: "player.room.error_forbidden",
  not_host: "player.room.error_forbidden",
};

export function useRoomFailure() {
  const { t } = useTranslation();
  return useCallback(
    (error: unknown) => {
      if (import.meta.env.DEV) console.error("[rooms]", error);
      const key =
        error instanceof RealtimeError ? MESSAGES[error.code] : undefined;
      showToast(t(key ?? "friends.action_failed"), "error");
    },
    [t],
  );
}
