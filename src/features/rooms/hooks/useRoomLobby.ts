import { useMemo } from "react";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomFailure } from "./useRoomFailure";
import { useSignedInUserId } from "./useSignedInUserId";

export function useRoomLobby() {
  const failed = useRoomFailure();
  const signedIn = useSignedInUserId() !== null;
  const inRoom = useRoomsStore((state) => state.room !== null);
  const invites = useRoomsStore((state) => state.invites);
  const store = useRoomsStore.getState;

  return useMemo(() => {
    if (!signedIn || inRoom) return null;
    return {
      invites: invites.map((invite) => ({
        roomId: invite.roomId,
        host: {
          id: invite.host.userId,
          displayName: invite.host.displayName,
          avatarUrl: invite.host.avatarUrl,
        },
      })),
      onStart: () => store().create().catch(failed),
      onAccept: (roomId: string) => {
        store().acceptInvite(roomId).catch(failed);
      },
      onDecline: (roomId: string) => {
        store().declineInvite(roomId).catch(failed);
      },
    };
  }, [signedIn, inRoom, invites, store, failed]);
}
