import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import {
  DialogActions,
  DialogButton,
  UserAvatar,
  type UserAvatarProps,
} from "@/shared/ui";
import { ROOM_COLLAPSE_MOTION } from "../lib/roomMotion";

const ACTION_CLASS = "!h-[34px] !rounded-control !text-body";

type InvitePerson = NonNullable<UserAvatarProps["user"]> & { id: string };

export interface RoomInvite {
  roomId: string;
  host: InvitePerson;
}

export interface RoomLobbyProps {
  invites: RoomInvite[];
  onStart?: () => Promise<void>;
  onAccept: (roomId: string) => void;
  onDecline: (roomId: string) => void;
}

type RoomInvitesListProps = Pick<
  RoomLobbyProps,
  "invites" | "onAccept" | "onDecline"
> & { inRoom: boolean };

export function RoomInvitesList({
  invites,
  onAccept,
  onDecline,
  inRoom,
}: RoomInvitesListProps) {
  const { t } = useTranslation();

  return (
    <AnimatePresence initial={false}>
      {invites.map((invite) => (
        <motion.div
          key={invite.roomId}
          {...ROOM_COLLAPSE_MOTION}
          className="overflow-hidden select-none"
        >
          <div className="pb-[6px]">
            <div className="flex flex-col gap-[8px] rounded-item bg-fill-subtle p-[10px]">
              <div className="flex min-w-0 items-center gap-[10px]">
                <UserAvatar user={invite.host} size={40} />
                <span className="min-w-0 flex-1 text-label font-[600] leading-[18px] text-text-primary">
                  {t("player.room.invited_you", {
                    name: invite.host.displayName ?? "",
                  })}
                </span>
              </div>
              <DialogActions>
                <DialogButton
                  className={ACTION_CLASS}
                  onClick={() => onDecline(invite.roomId)}
                >
                  {t("friends.decline")}
                </DialogButton>
                <DialogButton
                  variant="primary"
                  className={ACTION_CLASS}
                  onClick={() => onAccept(invite.roomId)}
                >
                  {t(inRoom ? "player.room.switch" : "player.room.join")}
                </DialogButton>
              </DialogActions>
            </div>
          </div>
        </motion.div>
      ))}
    </AnimatePresence>
  );
}
