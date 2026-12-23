import { useMemo } from "react";
import UserPlusIcon from "~icons/ph/user-plus-bold";
import { useTranslation } from "@/languages";
import {
  FriendsModalShell,
  PendingInviteRow,
  PersonList,
  RoomMemberRow,
  openPersonProfile,
  type FriendPerson,
} from "@/features/friends";
import { RoomControlMorphIcon } from "./RoomControlMorphIcon";
import { RoomLinkTile, RoomTile } from "./RoomTile";

interface RoomMembersModalProps {
  open: boolean;
  onClose: () => void;
  host: FriendPerson;
  members: FriendPerson[];
  pending: FriendPerson[];
  memberCount: number;
  controllerIds: ReadonlySet<string>;
  mutedIds: ReadonlySet<string>;
  awayIds: ReadonlySet<string>;
  allowControl: boolean;
  isHost: boolean;
  onAllowControlChange: (allow: boolean) => void;
  onToggleControl: (userId: string) => void;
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
  mutedIds,
  awayIds,
  allowControl,
  isHost,
  onAllowControlChange,
  onToggleControl,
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
      {isHost ? (
        <div className="mt-4 flex gap-[8px]">
          <RoomTile
            tall
            icon={<UserPlusIcon width={18} height={18} />}
            label={t("player.room.call")}
            onClick={onInvite}
          />
          <RoomLinkTile tall onCopy={onCopyLink} />
          <RoomTile
            tall
            icon={<RoomControlMorphIcon shared={allowControl} size={18} />}
            label={t(
              allowControl
                ? "player.room.everyone_controls"
                : "player.room.host_controls",
            )}
            face={allowControl ? "all" : "host"}
            on={allowControl}
            onClick={() => onAllowControlChange(!allowControl)}
          />
        </div>
      ) : null}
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
                muted={mutedIds.has(person.id)}
                away={awayIds.has(person.id)}
                onToggleControl={onToggleControl}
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
    </FriendsModalShell>
  );
}
