import { useMemo } from "react";
import { useTranslation } from "@/languages";
import { DialogActions, DialogButton } from "@/shared/ui";
import {
  FriendsModalShell,
  PendingInviteRow,
  PersonList,
  RoomMemberRow,
  openPersonProfile,
  type FriendPerson,
} from "@/features/friends";
import { CopyLinkButton } from "./CopyLinkButton";

interface RoomMembersModalProps {
  open: boolean;
  onClose: () => void;
  host: FriendPerson;
  members: FriendPerson[];
  pending: FriendPerson[];
  memberCount: number;
  controllerIds: ReadonlySet<string>;
  forbiddenIds: ReadonlySet<string>;
  allowControl: boolean;
  isHost: boolean;
  onToggleControl: (userId: string) => void;
  onToggleForbid: (userId: string) => void;
  onRemove: (userId: string) => void;
  onCancelInvite: (userId: string) => void;
  onCopyLink: () => Promise<void>;
  onInvite: () => void;
}

const personOf = (person: FriendPerson) => person;

export function RoomMembersModal({
  open,
  onClose,
  host,
  members,
  pending,
  memberCount,
  controllerIds,
  forbiddenIds,
  allowControl,
  isHost,
  onToggleControl,
  onToggleForbid,
  onRemove,
  onCancelInvite,
  onCopyLink,
  onInvite,
}: RoomMembersModalProps) {
  const { t } = useTranslation();
  const people = useMemo(
    () => [host, ...members, ...pending],
    [host, members, pending],
  );
  const pendingIds = useMemo(
    () => new Set(pending.map((person) => person.id)),
    [pending],
  );

  const openProfile = (person: FriendPerson) => {
    onClose();
    openPersonProfile(person);
  };

  return (
    <FriendsModalShell
      open={open}
      onClose={onClose}
      title={t("player.room.members")}
      count={memberCount + 1}
    >
      <p className="m-0 mt-1.5 truncate text-body font-[500] text-text-tertiary">
        {t(
          allowControl
            ? "player.room.control_shared"
            : isHost
              ? "player.room.control_host_only"
              : "player.room.control_host_only_member",
        )}
      </p>
      <div className="-mx-2 -mb-2 overflow-hidden px-2 pb-2">
        <PersonList
          items={people}
          personOf={personOf}
          renderRow={(person) =>
            pendingIds.has(person.id) ? (
              <PendingInviteRow
                key={person.id}
                person={person}
                onOpen={openProfile}
                onCancel={isHost ? onCancelInvite : undefined}
              />
            ) : (
              <RoomMemberRow
                key={person.id}
                person={person}
                isHost={person.id === host.id}
                manageable={isHost}
                hasControl={controllerIds.has(person.id)}
                forbidden={forbiddenIds.has(person.id)}
                onToggleControl={onToggleControl}
                onToggleForbid={onToggleForbid}
                onRemove={onRemove}
                onOpen={openProfile}
              />
            )
          }
          status="ready"
          hasMore={false}
          onLoadMore={() => {}}
          onRetry={() => {}}
          emptyTitle={t("player.room.members")}
          emptyText=""
          searchPlaceholder={t("player.room.search")}
        />
      </div>
      {isHost ? (
        <DialogActions className="mt-4">
          <CopyLinkButton onCopy={onCopyLink} />
          <DialogButton variant="primary" onClick={onInvite}>
            {t("player.room.invite")}
          </DialogButton>
        </DialogActions>
      ) : null}
    </FriendsModalShell>
  );
}
