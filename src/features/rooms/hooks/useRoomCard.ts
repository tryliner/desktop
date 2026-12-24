import { useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "@/languages";
import type { RoomMember } from "@/shared/realtime/protocol";
import { showToast } from "@/shared/ui";
import { buildRoomUrl } from "@/shared/utils/share";
import { isMuted, mayControl } from "../lib/roomRights";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomFailure } from "./useRoomFailure";
import { useSignedInUserId } from "./useSignedInUserId";

const personOf = (member: RoomMember) => ({
  id: member.userId,
  displayName: member.displayName,
  avatarUrl: member.avatarUrl,
});

export function useRoomCard() {
  const { t } = useTranslation();
  const userId = useSignedInUserId();
  const room = useRoomsStore((state) => state.room);
  const ended = useRoomsStore((state) => state.ended);
  const store = useRoomsStore.getState;

  const failed = useRoomFailure();
  const guard = useCallback(
    (run: Promise<unknown>) => {
      run.catch(failed);
    },
    [failed],
  );

  const findBusy = useCallback(
    (userIds: string[]) => store().busyAmong(userIds),
    [store],
  );

  useEffect(() => {
    if (!ended) return;
    if (ended.reason === "removed") {
      showToast(t("player.room.removed_from"), "info");
    } else {
      showToast(t("player.room.ended_by_host"), "info");
    }
    store().dismissEnded();
  }, [ended, store, t]);

  return useMemo(() => {
    if (!room) return null;
    const hostMember =
      room.members.find((member) => member.userId === room.hostId) ?? null;
    if (!hostMember) return null;
    const isHost = userId === room.hostId;
    const members = room.members.filter(
      (member) => member.userId !== room.hostId,
    );
    const ids = (pick: (member: RoomMember) => boolean) =>
      new Set(
        room.members.filter(pick).map((member) => member.userId),
      ) as ReadonlySet<string>;
    const shared = room.settings.controlMode === "members";

    return {
      isHost,
      controls: !!userId && mayControl(room, userId),
      muted: !!userId && isMuted(room, userId),
      onMutedChange: (muted: boolean) => {
        if (userId) guard(store().setMuted(userId, muted));
      },
      host: personOf(hostMember),
      name: hostMember.displayName,
      participants: members.map(personOf),
      participantCount: members.length,
      pending: room.invites.map((invitee) => ({
        id: invitee.userId,
        displayName: invitee.displayName,
        avatarUrl: invitee.avatarUrl,
      })),
      allowControl: shared,
      onAllowControlChange: (allow: boolean) =>
        guard(store().setControlMode(allow ? "members" : "host")),
      onCopyLink: () => navigator.clipboard.writeText(buildRoomUrl(room.id)),
      inviteMember: (id: string) => store().invite(id),
      cancelInvite: (id: string) => store().cancelInvite(id),
      findBusy,
      onCancelInvite: (id: string) => guard(store().cancelInvite(id)),
      onEnd: () => guard(isHost ? store().end() : store().leave()),
      onRemoveParticipant: (id: string) => guard(store().kick(id)),
      controllerIds: ids((member) => mayControl(room, member.userId)),
      mutedIds: ids((member) => member.muted),
      awayIds: ids((member) => !member.online),
      onToggleParticipantControl: (id: string) =>
        guard(
          store().setMemberControl(
            id,
            mayControl(room, id)
              ? shared
                ? "forbidden"
                : "none"
              : shared
                ? "none"
                : "granted",
          ),
        ),
    };
  }, [room, userId, guard, store, findBusy]);
}
