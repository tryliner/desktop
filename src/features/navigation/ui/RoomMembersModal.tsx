import { useMemo } from "react";
import { useTranslation } from "@/languages";
import {
  FriendsModalShell,
  PersonList,
  RoomMemberRow,
  type FriendPerson,
} from "@/features/friends";

interface RoomMembersModalProps {
  open: boolean;
  onClose: () => void;
  host: FriendPerson;
  members: FriendPerson[];
  memberCount: number;
  controllerIds: ReadonlySet<string>;
  onToggleControl: (userId: string) => void;
  onRemove: (userId: string) => void;
}

const personOf = (person: FriendPerson) => person;

export function RoomMembersModal({
  open,
  onClose,
  host,
  members,
  memberCount,
  controllerIds,
  onToggleControl,
  onRemove,
}: RoomMembersModalProps) {
  const { t } = useTranslation();
  const people = useMemo(() => [host, ...members], [host, members]);

  return (
    <FriendsModalShell
      open={open}
      onClose={onClose}
      title={t("player.room.members")}
      count={memberCount + 1}
    >
      <div className="-mx-2 -mb-2 overflow-hidden px-2 pb-2">
        <PersonList
          items={people}
          personOf={personOf}
          renderRow={(person) => (
            <RoomMemberRow
              key={person.id}
              person={person}
              isHost={person.id === host.id}
              hasControl={controllerIds.has(person.id)}
              onToggleControl={onToggleControl}
              onRemove={onRemove}
            />
          )}
          status="ready"
          hasMore={false}
          onLoadMore={() => {}}
          onRetry={() => {}}
          emptyTitle={t("player.room.members")}
          emptyText=""
        />
      </div>
    </FriendsModalShell>
  );
}
