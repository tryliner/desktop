import { useEffect } from "react";
import { useTranslation } from "@/languages";
import { showToast, UserAvatar } from "@/shared/ui";
import { useRoomsStore } from "../store/useRoomsStore";
import { useSignedInUserId } from "./useSignedInUserId";

export function useRoomMemberToasts(): void {
  const { t } = useTranslation();
  const userId = useSignedInUserId();

  useEffect(
    () =>
      useRoomsStore.subscribe(({ room }, previous) => {
        if (!room || room.id !== previous.room?.id) return;
        if (room.hostId !== userId) return;
        const known = new Set(
          previous.room.members.map((member) => member.userId),
        );
        for (const member of room.members) {
          if (known.has(member.userId)) continue;
          const person = {
            id: member.userId,
            displayName: member.displayName,
            avatarUrl: member.avatarUrl,
          };
          showToast(
            t("player.room.member_joined", { name: member.displayName ?? "" }),
            { icon: <UserAvatar user={person} size={20} /> },
          );
        }
      }),
    [userId, t],
  );
}
