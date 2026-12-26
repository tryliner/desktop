import { useEffect, useMemo, useState } from "react";
import { RoomInviteModal, useFriendsStore } from "@/features/friends";
import { QueueRoomCard, type QueueRoomProps } from "./QueueRoomCard";

/** the room card with its invite window; opening it leaves the drawer around alone */
export function QueueRoom({ room }: { room: QueueRoomProps }) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const { inviteMember, cancelInvite, findBusy, ...card } = room;
  const inRoomIds = useMemo(
    () =>
      new Set([room.host.id, ...room.participants.map((person) => person.id)]),
    [room.host.id, room.participants],
  );
  const invitedIds = useMemo(
    () => new Set(room.pending.map((person) => person.id)),
    [room.pending],
  );

  // get the friends early, so the window opens with the list and not with a skeleton
  useEffect(() => {
    if (!room.isHost) return;
    const friends = useFriendsStore.getState();
    if (friends.friendsStatus !== "ready") void friends.load();
  }, [room.isHost]);

  return (
    <>
      <QueueRoomCard {...card} onInvite={() => setInviteOpen(true)} />
      {room.isHost ? (
        <RoomInviteModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          excludedIds={inRoomIds}
          invitedIds={invitedIds}
          onInvite={inviteMember}
          onCancel={cancelInvite}
          findBusy={findBusy}
        />
      ) : null}
    </>
  );
}
