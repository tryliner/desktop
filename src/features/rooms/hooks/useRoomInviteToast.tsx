import { useEffect, useRef } from "react";
import { useTranslation } from "@/languages";
import {
  dismissToast,
  showToast,
  TOAST_PERSISTENT,
  UserAvatar,
} from "@/shared/ui";
import { enterOrAsk } from "../store/roomSwitch";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomJoinOutcome } from "./useRoomJoinOutcome";
import { useSignedInUserId } from "./useSignedInUserId";

export function useRoomInviteToast() {
  const { t } = useTranslation();
  const invites = useRoomsStore((state) => state.invites);
  const inRoom = useRoomsStore((state) => state.room !== null);
  const userId = useSignedInUserId();
  const report = useRoomJoinOutcome();
  const shown = useRef(new Set<string>());

  useEffect(() => {
    const pending = new Map(
      invites.map((invite) => [
        `room-invite:${invite.roomId}:${invite.expiresAt}`,
        invite,
      ]),
    );

    for (const id of shown.current) {
      if (pending.has(id)) continue;
      shown.current.delete(id);
      dismissToast(id);
    }

    for (const [id, invite] of pending) {
      if (shown.current.has(id)) continue;
      shown.current.add(id);
      const host = {
        id: invite.host.userId,
        displayName: invite.host.displayName,
        avatarUrl: invite.host.avatarUrl,
      };
      showToast(
        t("player.room.invited_you", { name: host.displayName ?? "" }),
        {
          id,
          duration: TOAST_PERSISTENT,
          icon: <UserAvatar user={host} size={20} />,
          action: {
            label: t(inRoom ? "player.room.switch" : "player.room.join"),
            onClick: () => {
              enterOrAsk(invite.roomId, userId, () =>
                report(useRoomsStore.getState().acceptInvite(invite.roomId)),
              );
            },
          },
        },
      );
    }
  }, [invites, inRoom, userId, t, report]);
}
