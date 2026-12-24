import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LinkLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import {
  DialogActions,
  DialogButton,
  Tooltip,
  showToast,
  UserAvatar,
  type UserAvatarProps,
} from "@/shared/ui";
import { RoomControlMorphIcon } from "./RoomControlMorphIcon";
import { RoomMembersModal } from "./RoomMembersModal";

const MAX_STACKED_AVATARS = 3;
const STACK_AVATAR_SIZE = 16;
const STACK_OVERLAP = 5;
const STACK_GAP = 2;
const STACK_CUTOUT_RADIUS = STACK_AVATAR_SIZE / 2 + STACK_GAP;
const STACK_CUTOUT_MASK = `radial-gradient(circle ${STACK_CUTOUT_RADIUS}px at ${
  STACK_AVATAR_SIZE * 1.5 - STACK_OVERLAP
}px 50%, transparent ${STACK_CUTOUT_RADIUS - 0.5}px, #000 ${STACK_CUTOUT_RADIUS}px)`;
const ACTION_CLASS = "!h-[34px] !rounded-control !text-body";
const AVATAR_FADE = {
  initial: { opacity: 0, scale: 0.85 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.85 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

type RoomUser = NonNullable<UserAvatarProps["user"]> & { id: string };

export interface QueueRoomCardProps {
  isHost: boolean;
  host: RoomUser;
  name: string;
  participants: RoomUser[];
  pending: RoomUser[];
  participantCount: number;
  allowControl: boolean;
  onAllowControlChange: (allow: boolean) => void;
  onCopyLink: () => Promise<void>;
  onInvite: () => void;
  onCancelInvite: (userId: string) => void;
  onEnd: () => void;
  onRemoveParticipant: (userId: string) => void;
  controllerIds: ReadonlySet<string>;
  forbiddenIds: ReadonlySet<string>;
  onToggleParticipantControl: (userId: string) => void;
  onToggleParticipantForbid: (userId: string) => void;
}

export type QueueRoomProps = Omit<QueueRoomCardProps, "onInvite"> & {
  inviteMember: (userId: string) => Promise<void>;
  cancelInvite: (userId: string) => Promise<void>;
  findBusy: (userIds: string[]) => Promise<string[]>;
};

export function QueueRoomCard({
  isHost,
  host,
  name,
  participants,
  pending,
  participantCount,
  allowControl,
  onAllowControlChange,
  onCopyLink,
  onInvite,
  onCancelInvite,
  onEnd,
  onRemoveParticipant,
  controllerIds,
  forbiddenIds,
  onToggleParticipantControl,
  onToggleParticipantForbid,
}: QueueRoomCardProps) {
  const { t } = useTranslation();
  const [membersOpen, setMembersOpen] = useState(false);
  const copyLink = () =>
    onCopyLink().then(
      () => showToast(t("common.link_copied"), "checkmark"),
      () => showToast(t("friends.action_failed"), "error"),
    );
  const stacked = [
    ...participants.map((user) => ({ user, waiting: false })),
    ...pending.map((user) => ({ user, waiting: true })),
  ].slice(0, MAX_STACKED_AVATARS);
  const stackedCount = stacked.length;
  const pendingCount = pending.length;
  const controlLabel = t(
    allowControl
      ? "player.room.control_shared"
      : isHost
        ? "player.room.control_host_only"
        : "player.room.control_host_only_member",
  );

  return (
    <div className="flex flex-col gap-[8px] rounded-item bg-fill-subtle p-[10px] select-none">
      <div className="flex min-w-0 items-center gap-[10px]">
        <UserAvatar user={host} size={40} />
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="truncate text-label font-[600] leading-[18px] text-text-primary">
            {t("player.room.title", { name })}
          </span>
          <button
            type="button"
            onClick={() => setMembersOpen(true)}
            aria-label={t("player.room.members")}
            className={cn(
              "flex h-[16px] max-w-full min-w-0 cursor-pointer items-center self-start border-0 bg-transparent p-0 transition-opacity duration-150 hover:opacity-80",
              stackedCount > 0 && "gap-[5px]",
            )}
          >
            <div className="flex shrink-0 items-center">
              <AnimatePresence initial={false}>
                {stacked.map(({ user, waiting }, i) => (
                  <motion.div
                    key={user.id}
                    {...AVATAR_FADE}
                    className={cn(
                      "shrink-0 rounded-full transition-[opacity,filter] duration-300",
                      waiting && "opacity-45 saturate-50",
                    )}
                    style={{
                      marginLeft: i > 0 ? -STACK_OVERLAP : 0,
                      maskImage:
                        i < stackedCount - 1 ? STACK_CUTOUT_MASK : undefined,
                    }}
                  >
                    <UserAvatar
                      user={user}
                      size={STACK_AVATAR_SIZE}
                      className="rounded-full border-0"
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <AnimatePresence mode="popLayout" initial={false}>
              {participantCount + pendingCount > 0 ? (
                <motion.span
                  key="counts"
                  {...AVATAR_FADE}
                  className="truncate text-caption leading-[16px] tabular-nums text-text-tertiary"
                >
                  {[
                    participantCount > 0
                      ? t("player.room.listening", { count: participantCount })
                      : null,
                    pendingCount > 0
                      ? t("player.room.invited_count", { count: pendingCount })
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </motion.span>
              ) : (
                <motion.span
                  key="empty"
                  {...AVATAR_FADE}
                  className="truncate text-caption leading-[16px] text-text-tertiary"
                >
                  {t("player.room.no_listeners")}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
        <Tooltip content={controlLabel} side="bottom" sideOffset={8}>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onAllowControlChange(!allowControl)}
            aria-label={controlLabel}
            aria-pressed={allowControl}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-[4px] text-text-secondary transition-[color,transform] duration-150 hover:text-text-primary active:scale-[0.9] disabled:cursor-default disabled:hover:text-text-secondary disabled:active:scale-100"
          >
            <RoomControlMorphIcon shared={allowControl} size={20} />
          </button>
        </Tooltip>
      </div>

      <DialogActions>
        {isHost ? (
          <>
            <DialogButton className={ACTION_CLASS} onClick={copyLink}>
              <LinkLine size={14} />
              {t("player.room.copy_link")}
            </DialogButton>
            <DialogButton className={ACTION_CLASS} onClick={onInvite}>
              {t("player.room.invite")}
            </DialogButton>
          </>
        ) : null}
        <DialogButton variant="danger" className={ACTION_CLASS} onClick={onEnd}>
          {t(isHost ? "player.room.end" : "player.room.leave")}
        </DialogButton>
      </DialogActions>

      <RoomMembersModal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        host={host}
        members={participants}
        pending={pending}
        memberCount={participantCount}
        controllerIds={controllerIds}
        forbiddenIds={forbiddenIds}
        allowControl={allowControl}
        isHost={isHost}
        onToggleControl={onToggleParticipantControl}
        onToggleForbid={onToggleParticipantForbid}
        onRemove={onRemoveParticipant}
        onCancelInvite={onCancelInvite}
        onCopyLink={copyLink}
        onInvite={() => {
          setMembersOpen(false);
          onInvite();
        }}
      />
    </div>
  );
}

export default QueueRoomCard;
