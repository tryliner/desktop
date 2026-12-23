import { useMemo } from "react";
import { sharedStart } from "../lib/sharedSound";
import { enterOrAsk } from "../store/roomSwitch";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomFailure } from "./useRoomFailure";
import { useRoomJoinOutcome } from "./useRoomJoinOutcome";
import { useSignedInUserId } from "./useSignedInUserId";

export function useRoomLobby() {
  const failed = useRoomFailure();
  const report = useRoomJoinOutcome();
  const userId = useSignedInUserId();
  const inRoom = useRoomsStore((state) => state.room !== null);
  const invites = useRoomsStore((state) => state.invites);
  const store = useRoomsStore.getState;

  return useMemo(() => {
    if (!userId) return null;
    return {
      invites: invites.map((invite) => ({
        roomId: invite.roomId,
        host: {
          id: invite.host.userId,
          displayName: invite.host.displayName,
          avatarUrl: invite.host.avatarUrl,
        },
      })),
      onStart: inRoom
        ? undefined
        : () => store().create(sharedStart()).catch(failed),
      onAccept: (roomId: string) => {
        enterOrAsk(roomId, userId, () => report(store().acceptInvite(roomId)));
      },
      onDecline: (roomId: string) => {
        store().declineInvite(roomId).catch(failed);
      },
    };
  }, [userId, inRoom, invites, store, failed, report]);
}
