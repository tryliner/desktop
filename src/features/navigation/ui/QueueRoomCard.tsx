import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LinkLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import {
  DialogActions,
  DialogButton,
  Tooltip,
  UserAvatar,
  type UserAvatarProps,
} from "@/shared/ui";
import { RoomControlMorphIcon } from "./RoomControlMorphIcon";
import { RoomMembersModal } from "./RoomMembersModal";

const MAX_STACKED_AVATARS = 3;
const STACK_AVATAR_SIZE = 18;
const STACK_OVERLAP = 6;
const STACK_GAP = 2;
// each avatar is cut where the next one sits, leaving a see-through gap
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
  host: RoomUser;
  name: string;
  participants: RoomUser[];
  participantCount: number;
  allowControl: boolean;
  onAllowControlChange: (allow: boolean) => void;
  onCopyLink: () => void;
  onInvite: () => void;
  onEnd: () => void;
  onRemoveParticipant: (userId: string) => void;
  /** listeners given control one by one, on top of `allowControl` for everyone */
  controllerIds: ReadonlySet<string>;
  onToggleParticipantControl: (userId: string) => void;
}

export function QueueRoomCard({
  host,
  name,
  participants,
  participantCount,
  allowControl,
  onAllowControlChange,
  onCopyLink,
  onInvite,
  onEnd,
  onRemoveParticipant,
  controllerIds,
  onToggleParticipantControl,
}: QueueRoomCardProps) {
  const { t } = useTranslation();
  const [membersOpen, setMembersOpen] = useState(false);
  const stacked = participants.slice(0, MAX_STACKED_AVATARS);
  const stackedCount = stacked.length;
  const controlLabel = t(
    allowControl
      ? "player.room.control_shared"
      : "player.room.control_host_only",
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
            className="flex h-[18px] min-w-0 cursor-pointer items-center gap-[5px] self-start border-0 bg-transparent p-0 transition-opacity duration-150 hover:opacity-80"
          >
            <div className="flex shrink-0 items-center">
              <AnimatePresence initial={false}>
                {stacked.map((user, i) => (
                  <motion.div
                    key={user.id}
                    {...AVATAR_FADE}
                    className="shrink-0 rounded-full"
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
            <AnimatePresence initial={false}>
              {participantCount > 0 && (
                <motion.span
                  {...AVATAR_FADE}
                  className="truncate text-caption leading-[18px] tabular-nums text-text-tertiary"
                >
                  {t("player.room.listening", { count: participantCount })}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
        <Tooltip content={controlLabel} side="bottom" sideOffset={8}>
          <button
            type="button"
            onClick={() => onAllowControlChange(!allowControl)}
            aria-label={controlLabel}
            aria-pressed={allowControl}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-[4px] text-text-secondary transition-[color,transform] duration-150 hover:text-text-primary active:scale-[0.9]"
          >
            <RoomControlMorphIcon shared={allowControl} size={20} />
          </button>
        </Tooltip>
      </div>

      <DialogActions>
        <DialogButton className={ACTION_CLASS} onClick={onCopyLink}>
          <LinkLine size={14} />
          {t("player.room.copy_link")}
        </DialogButton>
        <DialogButton className={ACTION_CLASS} onClick={onInvite}>
          {t("player.room.invite")}
        </DialogButton>
        <DialogButton variant="danger" className={ACTION_CLASS} onClick={onEnd}>
          {t("player.room.end")}
        </DialogButton>
      </DialogActions>

      <RoomMembersModal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        host={host}
        members={participants}
        memberCount={participantCount}
        controllerIds={controllerIds}
        onToggleControl={onToggleParticipantControl}
        onRemove={onRemoveParticipant}
      />
    </div>
  );
}

export function QueueRoomCardSkeleton() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-[8px] rounded-item bg-fill-subtle p-[10px]"
    >
      <div className="flex items-center gap-[10px]">
        <div className="size-[40px] shrink-0 animate-pulse rounded-item bg-fill" />
        <div className="flex flex-1 flex-col gap-[6px]">
          <div className="h-[13px] w-[45%] animate-pulse rounded bg-fill" />
          <div className="h-[11px] w-[30%] animate-pulse rounded bg-fill-subtle" />
        </div>
      </div>
      <div className="flex gap-[8px]">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-[34px] flex-1 animate-pulse rounded-control bg-fill"
          />
        ))}
      </div>
    </div>
  );
}

export default QueueRoomCard;
