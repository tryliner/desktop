import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import PlusIcon from "~icons/ph/plus-bold";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { UserAvatar, type UserAvatarProps } from "@/shared/ui";
import {
  ICON_VOLUME_HIGH,
  ICON_VOLUME_MUTE,
  PlayerMorphIcon,
} from "@/shared/ui/morphPlayerIcons";
import { ROOM_POP_MOTION } from "../lib/roomMotion";
import { RoomControlMorphIcon } from "./RoomControlMorphIcon";
import { RoomMembersModal } from "./RoomMembersModal";
import { RoomLinkTile, RoomTile } from "./RoomTile";

const MAX_FACES = 5;
const FACE_SIZE = 34;

type RoomUser = NonNullable<UserAvatarProps["user"]> & { id: string };

export interface QueueRoomCardProps {
  isHost: boolean;
  controls: boolean;
  muted: boolean;
  coverUrl?: string;
  host: RoomUser;
  name: string;
  participants: RoomUser[];
  pending: RoomUser[];
  participantCount: number;
  allowControl: boolean;
  onAllowControlChange: (allow: boolean) => void;
  onMutedChange: (muted: boolean) => void;
  onCopyLink: () => Promise<void>;
  onInvite: () => void;
  onCancelInvite: (userId: string) => void;
  onEnd: () => void;
  onRemoveParticipant: (userId: string) => void;
  controllerIds: ReadonlySet<string>;
  mutedIds: ReadonlySet<string>;
  awayIds: ReadonlySet<string>;
  onToggleParticipantControl: (userId: string) => void;
}

export type QueueRoomProps = Omit<
  QueueRoomCardProps,
  "onInvite" | "coverUrl"
> & {
  inviteMember: (userId: string) => Promise<void>;
  cancelInvite: (userId: string) => Promise<void>;
  findBusy: (userIds: string[]) => Promise<string[]>;
};

export function QueueRoomCard({
  isHost,
  controls,
  muted,
  coverUrl,
  host,
  name,
  participants,
  pending,
  participantCount,
  allowControl,
  onAllowControlChange,
  onMutedChange,
  onCopyLink,
  onInvite,
  onCancelInvite,
  onEnd,
  onRemoveParticipant,
  controllerIds,
  mutedIds,
  awayIds,
  onToggleParticipantControl,
}: QueueRoomCardProps) {
  const { t } = useTranslation();
  const [membersOpen, setMembersOpen] = useState(false);
  const everyone = [host, ...participants, ...pending];
  const crowded = everyone.length > MAX_FACES;
  const faces = everyone.slice(0, crowded ? MAX_FACES - 1 : MAX_FACES);
  const waiting = new Set(pending.map((person) => person.id));
  const listeners = isHost ? participantCount : participantCount - 1;
  const summary = [
    isHost
      ? null
      : t(controls ? "player.room.you_control" : "player.room.you_listen"),
    listeners > 0
      ? t("player.room.listening", { count: listeners })
      : isHost && pending.length === 0
        ? t("player.room.no_listeners")
        : null,
    isHost && pending.length > 0
      ? t("player.room.invited_count", { count: pending.length })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="relative isolate flex flex-col gap-[12px] overflow-hidden rounded-[16px] bg-fill-subtle p-[12px] select-none">
      {coverUrl ? (
        <img
          src={coverUrl}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full scale-150 object-cover opacity-25 blur-[36px] saturate-150"
        />
      ) : null}
      <div className="flex min-w-0 items-start gap-[10px]">
        <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <span className="truncate text-[15px] font-[600] leading-[19px] text-text-primary">
            {t("player.room.title", { name })}
          </span>
          <span className="truncate text-caption leading-[16px] tabular-nums text-text-secondary">
            {summary}
          </span>
        </div>
        <button
          type="button"
          onClick={onEnd}
          className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-body font-[600] leading-[19px] text-accent-secondary transition-opacity duration-150 hover:opacity-75"
        >
          {t(isHost ? "player.room.end" : "player.room.leave")}
        </button>
      </div>

      <div className="flex items-center gap-[6px]">
        <button
          type="button"
          onClick={() => setMembersOpen(true)}
          aria-label={t("player.room.members")}
          className="flex min-w-0 cursor-pointer items-center gap-[6px] border-0 bg-transparent p-0"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {faces.map((user) => (
              <motion.span
                key={user.id}
                layout="position"
                {...ROOM_POP_MOTION}
                className="shrink-0"
              >
                <UserAvatar
                  user={user}
                  size={FACE_SIZE}
                  className={cn(
                    "rounded-full border-0 transition-[opacity,filter] duration-300",
                    (waiting.has(user.id) || awayIds.has(user.id)) &&
                      "opacity-40 saturate-50",
                  )}
                />
              </motion.span>
            ))}
          </AnimatePresence>
          {crowded ? (
            <span className="grid h-[34px] min-w-[34px] shrink-0 place-items-center rounded-full bg-fill px-[6px] text-caption font-[600] tabular-nums text-text-secondary">
              +{everyone.length - faces.length}
            </span>
          ) : null}
        </button>
        {isHost ? (
          <motion.button
            type="button"
            layout="position"
            whileTap={{ scale: 0.92 }}
            onClick={onInvite}
            aria-label={t("player.room.invite")}
            title={t("player.room.invite")}
            className="grid h-[34px] w-[34px] shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-fill p-0 text-text-primary transition-colors duration-150 hover:bg-fill-hover"
          >
            <PlusIcon width={15} height={15} />
          </motion.button>
        ) : null}
      </div>

      <div className="flex gap-[8px]">
        {isHost ? (
          <>
            <RoomTile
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
            <RoomLinkTile onCopy={onCopyLink} />
          </>
        ) : (
          <RoomTile
            icon={
              <PlayerMorphIcon
                icon={muted ? ICON_VOLUME_MUTE : ICON_VOLUME_HIGH}
                size={18}
              />
            }
            label={t(muted ? "player.room.unmute" : "player.room.mute")}
            face={muted ? "muted" : "sound"}
            on={muted}
            onClick={() => onMutedChange(!muted)}
          />
        )}
      </div>

      <RoomMembersModal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        host={host}
        members={participants}
        pending={pending}
        memberCount={participantCount}
        controllerIds={controllerIds}
        mutedIds={mutedIds}
        awayIds={awayIds}
        allowControl={allowControl}
        isHost={isHost}
        onAllowControlChange={onAllowControlChange}
        onToggleControl={onToggleParticipantControl}
        onRemove={onRemoveParticipant}
        onCancelInvite={onCancelInvite}
        onCopyLink={onCopyLink}
        onInvite={() => {
          setMembersOpen(false);
          onInvite();
        }}
      />
    </div>
  );
}

export default QueueRoomCard;
