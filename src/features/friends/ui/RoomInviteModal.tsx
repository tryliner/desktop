import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/languages";
import { RealtimeError } from "@/shared/realtime/realtimeClient";
import { showToast } from "@/shared/ui";
import { useOnlineFirstFriends } from "../hooks/useOnlineFirstFriends";
import { openPersonProfile } from "../lib/openPersonProfile";
import type { FriendEntry } from "../model/types";
import { useFriendsStore } from "../store/useFriendsStore";
import { FriendsModalShell } from "./FriendsModalShell";
import { PersonList } from "./PersonList";
import { personName, SendRow, type SendState } from "./PersonRows";

interface RoomInviteModalProps {
  open: boolean;
  onClose: () => void;
  excludedIds: ReadonlySet<string>;
  invitedIds: ReadonlySet<string>;
  onInvite: (userId: string) => Promise<void>;
  onCancel: (userId: string) => Promise<void>;
  findBusy: (userIds: string[]) => Promise<string[]>;
}

const BUSY_REFRESH_MS = 5000;

const personOfEntry = (entry: FriendEntry) => entry.user;

export function RoomInviteModal({
  open,
  onClose,
  excludedIds,
  invitedIds,
  onInvite,
  onCancel,
  findBusy,
}: RoomInviteModalProps) {
  const { t } = useTranslation();
  const { entries, status } = useOnlineFirstFriends(open, true);
  const cursor = useFriendsStore((state) => state.friendsCursor);
  const loadMore = useFriendsStore((state) => state.loadMoreFriends);
  const reload = useFriendsStore((state) => state.load);
  const [sent, setSent] = useState<Record<string, SendState>>({});
  const invitable = useMemo(
    () => entries.filter((entry) => !excludedIds.has(entry.user.id)),
    [entries, excludedIds],
  );

  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const invitableIds = invitable.map((entry) => entry.user.id).join();

  useEffect(() => {
    if (!open || !invitableIds) return;
    let active = true;
    const check = () =>
      findBusy(invitableIds.split(",")).then(
        (busy) => active && setBusyIds(new Set(busy)),
        () => {},
      );
    void check();
    const timer = setInterval(check, BUSY_REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [open, invitableIds, findBusy]);

  const mark = useCallback(
    (userId: string, next: SendState) =>
      setSent((current) => ({ ...current, [userId]: next })),
    [],
  );

  const run = useCallback(
    (userId: string, action: (userId: string) => Promise<void>) => {
      mark(userId, "sending");
      action(userId).then(
        () => mark(userId, "idle"),
        (error: unknown) => {
          mark(userId, "idle");
          const friend = entries.find((entry) => entry.user.id === userId);
          if (
            friend &&
            error instanceof RealtimeError &&
            error.code === "already_in_room"
          ) {
            setBusyIds((current) => new Set(current).add(userId));
            showToast(
              t("player.room.friend_in_other_room", {
                name: personName(friend.user),
              }),
              "error",
            );
            return;
          }
          showToast(t("friends.action_failed"), "error");
        },
      );
    },
    [mark, t, entries],
  );

  const hasFriends = entries.length > 0;
  const stateOf = (userId: string): SendState => {
    if (sent[userId] === "sending") return "sending";
    return invitedIds.has(userId) ? "sent" : "idle";
  };

  return (
    <FriendsModalShell
      open={open}
      onClose={onClose}
      title={t("player.room.invite")}
      count={invitable.length}
    >
      <PersonList
        items={invitable}
        personOf={personOfEntry}
        renderRow={(entry) => (
          <SendRow
            key={entry.user.id}
            entry={entry}
            state={stateOf(entry.user.id)}
            unavailableLabel={
              busyIds.has(entry.user.id)
                ? t("player.room.in_other_room")
                : undefined
            }
            onSend={(userId) => run(userId, onInvite)}
            onCancel={(userId) => run(userId, onCancel)}
            sendLabel={t("player.room.invite")}
            sentLabel={t("player.room.invited")}
            onOpen={(person) => {
              onClose();
              openPersonProfile(person);
            }}
          />
        )}
        status={status}
        hasMore={cursor !== null}
        onLoadMore={loadMore}
        onRetry={reload}
        emptyTitle={t(
          hasFriends
            ? "player.room.invite_all_here"
            : "friends.empty_friends_title",
        )}
        emptyText={hasFriends ? "" : t("player.room.invite_empty_text")}
      />
    </FriendsModalShell>
  );
}
