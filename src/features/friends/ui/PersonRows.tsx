import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { More2Fill } from "@mingcute/react";
import UserCheckIcon from "~icons/ph/user-check-bold";
import UserPlusIcon from "~icons/ph/user-plus-bold";
import UserMinusIcon from "~icons/ph/user-minus-bold";
import GameControllerIcon from "~icons/ph/game-controller-bold";
import HeadphonesIcon from "~icons/ph/headphones-bold";
import SpeakerSlashIcon from "~icons/ph/speaker-slash-bold";
import ClockIcon from "~icons/ph/clock-bold";
import CheckIcon from "~icons/ph/check-bold";
import XIcon from "~icons/ph/x-bold";
import { userDisplayName } from "@/entities/user";
import { useTranslation } from "@/languages";
import { useNowPlaying } from "@/shared/realtime";
import { cn } from "@/shared/lib";
import { ScrollableText, UserAvatar } from "@/shared/ui";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { formatAgo, formatSinceMonth } from "../lib/format";
import { EASE, ROW_MOTION, ROW_TRANSITION } from "../lib/motion";
import type {
  FriendEntry,
  FriendPerson,
  RequestEntry,
  VisitorFriendEntry,
} from "../model/types";

const ROW_CLASS =
  "relative flex h-14 shrink-0 items-center gap-3 rounded-item px-2 transition-colors duration-150";

const PILL_CLASS =
  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-[7px] rounded-full border-0 px-3 text-label font-[600] transition-[background-color,opacity,transform] duration-150 ease-out active:scale-[0.97] disabled:cursor-default disabled:opacity-50";

const ICON_PILL_CLASS = "w-8 justify-center px-0";

export function personName(person: FriendPerson): string {
  return userDisplayName(person) || person.username || "";
}

function PersonAvatar({
  person,
  online,
  dimmed = false,
}: {
  person: FriendPerson;
  online?: boolean;
  dimmed?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="relative shrink-0">
      <UserAvatar
        user={person}
        size={40}
        className={cn(
          "shrink-0 border-0 bg-bg-panel transition-[opacity,filter] duration-300",
          dimmed && "opacity-45 saturate-50",
        )}
      />
      {online ? (
        <span
          role="img"
          aria-label={t("now_playing.online")}
          className="pointer-events-none absolute -right-[3px] -bottom-[3px] size-[14px] rounded-full bg-bg-primary p-[2.5px]"
        >
          <span className="block size-full rounded-full bg-[#34c759]" />
        </span>
      ) : null}
    </div>
  );
}

function PersonText({ person }: { person: FriendPerson }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-px">
      <ScrollableText
        text={personName(person)}
        className="text-title leading-tight font-[600] text-text-primary"
      />
      {person.username ? (
        <ScrollableText
          text={`@${person.username}`}
          className="text-body leading-tight font-[500] text-text-tertiary"
        />
      ) : null}
    </div>
  );
}

interface RowFrameProps {
  person: FriendPerson;
  onOpen?: (person: FriendPerson) => void;
  highlighted?: boolean;
  online?: boolean;
  dimmed?: boolean;
  children: ReactNode;
}

function RowFrame({
  person,
  onOpen,
  highlighted,
  online,
  dimmed,
  children,
}: RowFrameProps) {
  return (
    <motion.div
      {...ROW_MOTION}
      onClick={onOpen ? () => onOpen(person) : undefined}
      className={cn(
        ROW_CLASS,
        "group",
        onOpen && "cursor-pointer",
        highlighted ? "bg-fill-subtle" : "hover:bg-fill-subtle",
      )}
    >
      <PersonAvatar person={person} online={online} dimmed={dimmed} />
      <PersonText person={person} />
      {children}
    </motion.div>
  );
}

const stop = (event: { stopPropagation: () => void }) =>
  event.stopPropagation();

interface FriendRowProps {
  entry: FriendEntry;
  live?: boolean;
  onRemove: (userId: string) => void;
  onOpen?: (person: FriendPerson) => void;
}

export function FriendRow({
  entry,
  live = true,
  onRemove,
  onOpen,
}: FriendRowProps) {
  const { t, locale } = useTranslation();
  const watched = useNowPlaying(live ? entry.user.id : null);
  const online =
    watched?.status === "ready" ? watched.online : Boolean(entry.online);
  const [menuOpen, setMenuOpen] = useState(false);
  const date = formatSinceMonth(entry.since, locale);
  return (
    <RowFrame
      person={entry.user}
      onOpen={onOpen}
      highlighted={menuOpen}
      online={online}
    >
      {date ? (
        <span
          className={cn(
            "shrink-0 text-caption font-[500] text-text-tertiary transition-opacity duration-150 group-hover:opacity-0",
            menuOpen && "opacity-0",
          )}
        >
          {t("friends.since", { date })}
        </span>
      ) : null}
      <div
        onClick={stop}
        className={cn(
          "absolute top-1/2 right-2 -translate-y-1/2 opacity-0 transition-opacity duration-150 group-hover:opacity-100",
          menuOpen && "opacity-100",
        )}
      >
        <DropdownMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          align="end"
          items={[
            {
              id: "remove",
              label: t("friends.remove"),
              icon: <UserMinusIcon width={15} height={15} />,
              onClick: () => onRemove(entry.user.id),
            },
          ]}
          trigger={
            <button
              type="button"
              aria-label={t("friends.remove")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-text-tertiary transition-colors duration-150 ease-out hover:text-text-primary active:scale-[0.96]"
            >
              <More2Fill size={18} />
            </button>
          }
        />
      </div>
    </RowFrame>
  );
}

export type SendState = "idle" | "sending" | "sent";

interface SendRowProps {
  entry: FriendEntry;
  state: SendState;
  onSend: (userId: string) => void;
  onCancel?: (userId: string) => void;
  sendLabel?: string;
  sentLabel?: string;
  note?: string;
  onOpen?: (person: FriendPerson) => void;
}

export function SendRow({
  entry,
  state,
  onSend,
  onCancel,
  sendLabel,
  sentLabel,
  note,
  onOpen,
}: SendRowProps) {
  const { t } = useTranslation();
  const sent = state === "sent";
  const cancellable = sent && onCancel !== undefined;
  const pressable = state === "idle" || cancellable;
  return (
    <RowFrame person={entry.user} online={entry.online} onOpen={onOpen}>
      {note && !sent ? (
        <span className="shrink-0 text-caption font-[500] text-text-tertiary">
          {note}
        </span>
      ) : null}
      <motion.button
        type="button"
        layout
        disabled={!pressable}
        whileTap={pressable ? { scale: 0.95 } : undefined}
        transition={{
          layout: { duration: 0.24, ease: EASE },
          scale: { duration: 0.14, ease: EASE },
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (cancellable) onCancel(entry.user.id);
          else onSend(entry.user.id);
        }}
        className={cn(
          VISITOR_PILL_CLASS,
          "group/send cursor-pointer disabled:cursor-default",
          sent
            ? "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/12 dark:text-emerald-400"
            : "bg-fill text-text-primary hover:bg-fill-strong",
          state === "sending" && "opacity-60",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={sent ? "sent" : "send"}
            {...VISITOR_CONTENT_MOTION}
            className="grid justify-items-center whitespace-nowrap"
          >
            <span
              className={cn(
                "col-start-1 row-start-1 inline-flex items-center gap-[6px]",
                cancellable &&
                  "group-hover/send:invisible group-focus-visible/send:invisible",
              )}
            >
              {sent ? (
                <CheckIcon width={14} height={14} className="shrink-0" />
              ) : null}
              <span>
                {sent
                  ? (sentLabel ?? t("share.sent"))
                  : (sendLabel ?? t("share.send"))}
              </span>
            </span>
            {cancellable ? (
              <span className="invisible col-start-1 row-start-1 group-hover/send:visible group-focus-visible/send:visible">
                {t("friends.cancel")}
              </span>
            ) : null}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </RowFrame>
  );
}

export function PendingInviteRow({
  person,
  onOpen,
  onCancel,
}: {
  person: FriendPerson;
  onOpen?: (person: FriendPerson) => void;
  onCancel?: (userId: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <RowFrame person={person} onOpen={onOpen} dimmed>
      <span className="shrink-0 text-caption font-[500] text-text-tertiary">
        {t("player.room.invite_pending")}
      </span>
      {onCancel ? (
        <div onClick={stop} className="shrink-0">
          <button
            type="button"
            onClick={() => onCancel(person.id)}
            className={cn(
              PILL_CLASS,
              "bg-fill-subtle text-text-secondary hover:bg-fill hover:text-text-primary",
            )}
          >
            {t("friends.cancel")}
          </button>
        </div>
      ) : null}
    </RowFrame>
  );
}

interface RoomMemberRowProps {
  person: FriendPerson;
  isHost: boolean;
  manageable: boolean;
  hasControl: boolean;
  muted: boolean;
  away: boolean;
  onToggleControl: (userId: string) => void;
  onRemove: (userId: string) => void;
  onOpen?: (person: FriendPerson) => void;
}

export function RoomMemberRow({
  person,
  isHost,
  manageable,
  hasControl,
  muted,
  away,
  onToggleControl,
  onRemove,
  onOpen,
}: RoomMemberRowProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const editable = manageable && !isHost;
  const RoleIcon = hasControl ? GameControllerIcon : HeadphonesIcon;
  const role = t(
    isHost
      ? "player.room.host"
      : hasControl
        ? "player.room.has_control"
        : "player.room.listens",
  );
  return (
    <RowFrame
      person={person}
      onOpen={onOpen}
      highlighted={menuOpen}
      dimmed={away}
    >
      {muted ? (
        <span
          role="img"
          aria-label={t("player.room.muted")}
          title={t("player.room.muted")}
          className="inline-flex shrink-0 text-text-tertiary"
        >
          <SpeakerSlashIcon width={14} height={14} />
        </span>
      ) : null}
      {editable ? (
        <motion.button
          type="button"
          role="switch"
          aria-checked={hasControl}
          aria-label={t("player.room.give_control")}
          title={t(
            hasControl
              ? "player.room.revoke_control"
              : "player.room.give_control",
          )}
          layout
          whileTap={{ scale: 0.95 }}
          transition={{
            layout: { duration: 0.24, ease: EASE },
            scale: { duration: 0.14, ease: EASE },
          }}
          onClick={(event) => {
            event.stopPropagation();
            onToggleControl(person.id);
          }}
          className={cn(
            VISITOR_PILL_CLASS,
            "cursor-pointer",
            hasControl
              ? "bg-text-primary text-bg-primary"
              : "bg-fill text-text-primary hover:bg-fill-strong",
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={hasControl ? "controls" : "listens"}
              {...VISITOR_CONTENT_MOTION}
              className="inline-flex items-center gap-[6px] whitespace-nowrap"
            >
              <RoleIcon width={14} height={14} className="shrink-0" />
              {role}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      ) : (
        <span className="shrink-0 text-caption font-[500] text-text-tertiary">
          {role}
        </span>
      )}
      {editable ? (
        <div onClick={stop} className="shrink-0">
          <DropdownMenu
            open={menuOpen}
            onOpenChange={setMenuOpen}
            align="end"
            items={[
              {
                id: "remove",
                label: t("player.room.remove_member"),
                icon: <UserMinusIcon width={15} height={15} />,
                danger: true,
                onClick: () => onRemove(person.id),
              },
            ]}
            trigger={
              <button
                type="button"
                aria-label={t("player.room.manage_member")}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-text-tertiary transition-colors duration-150 ease-out hover:text-text-primary active:scale-[0.96]"
              >
                <More2Fill size={18} />
              </button>
            }
          />
        </div>
      ) : null}
    </RowFrame>
  );
}

interface IncomingRowProps {
  entry: RequestEntry;
  onAccept: (userId: string) => void;
  onDecline: (userId: string) => void;
  onOpen?: (person: FriendPerson) => void;
}

export function IncomingRow({
  entry,
  onAccept,
  onDecline,
  onOpen,
}: IncomingRowProps) {
  const { t, locale } = useTranslation();
  return (
    <RowFrame person={entry.user} onOpen={onOpen}>
      <span className="shrink-0 text-caption font-[500] text-text-tertiary">
        {formatAgo(entry.createdAt, locale, t("friends.just_now"))}
      </span>
      <div onClick={stop} className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => onAccept(entry.user.id)}
          className={cn(
            PILL_CLASS,
            "bg-text-primary text-bg-primary hover:brightness-90",
          )}
        >
          <CheckIcon width={14} height={14} className="shrink-0" />
          {t("friends.accept")}
        </button>
        <button
          type="button"
          aria-label={t("friends.decline")}
          title={t("friends.decline")}
          onClick={() => onDecline(entry.user.id)}
          className={cn(
            PILL_CLASS,
            ICON_PILL_CLASS,
            "bg-fill text-text-primary hover:bg-fill-strong",
          )}
        >
          <XIcon width={12} height={12} />
        </button>
      </div>
    </RowFrame>
  );
}

interface OutgoingRowProps {
  entry: RequestEntry;
  onCancel: (userId: string) => void;
  onOpen?: (person: FriendPerson) => void;
}

export function OutgoingRow({ entry, onCancel, onOpen }: OutgoingRowProps) {
  const { t, locale } = useTranslation();
  return (
    <RowFrame person={entry.user} onOpen={onOpen}>
      <span className="shrink-0 text-caption font-[500] text-text-tertiary">
        {formatAgo(entry.createdAt, locale, t("friends.just_now"))}
      </span>
      <div onClick={stop} className="shrink-0">
        <button
          type="button"
          onClick={() => onCancel(entry.user.id)}
          className={cn(
            PILL_CLASS,
            "bg-fill-subtle text-text-secondary hover:bg-fill hover:text-text-primary",
          )}
        >
          {t("friends.cancel")}
        </button>
      </div>
    </RowFrame>
  );
}

interface AcceptedRowProps {
  person: FriendPerson;
  onUndo: (userId: string) => void;
}

export function AcceptedRow({ person, onUndo }: AcceptedRowProps) {
  const { t } = useTranslation();
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={ROW_TRANSITION}
      className="flex h-14 shrink-0 items-center gap-2.5 rounded-item bg-emerald-400/10 px-2.5 text-label font-[600] text-emerald-300"
    >
      <CheckIcon width={15} height={15} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {t("friends.now_friends", { name: personName(person) })}
      </span>
      <button
        type="button"
        onClick={() => onUndo(person.id)}
        className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-label font-[600] text-text-secondary transition-colors duration-150 hover:text-text-primary"
      >
        {t("friends.undo")}
      </button>
    </motion.div>
  );
}

interface VisitorRowProps {
  entry: VisitorFriendEntry;
  onAdd: (userId: string) => void;
  onAccept: (userId: string) => void;
  onOpen?: (person: FriendPerson) => void;
}

const VISITOR_CONTENT_MOTION = {
  initial: { opacity: 0, y: 6, filter: "blur(3px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: -6, filter: "blur(3px)" },
  transition: { duration: 0.2, ease: EASE },
};

const VISITOR_PILL_CLASS =
  "relative inline-flex h-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-0 px-3 text-label font-[600] transition-[background-color,color] duration-200 ease-out";

export function VisitorRow({
  entry,
  onAdd,
  onAccept,
  onOpen,
}: VisitorRowProps) {
  const { t } = useTranslation();
  const id = entry.user.id;
  const status = entry.friendship;

  const interactive = status === "none" || status === "received";
  const label =
    status === "friends"
      ? t("profile.friend_status")
      : status === "sent"
        ? t("profile.request_sent")
        : status === "received"
          ? t("friends.accept")
          : status === "none"
            ? t("common.add")
            : undefined;

  const surfaceClass =
    status === "friends"
      ? "cursor-default bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/12 dark:text-emerald-400"
      : status === "sent"
        ? "cursor-default bg-fill-subtle text-text-tertiary"
        : status === "received"
          ? "cursor-pointer bg-text-primary text-bg-primary hover:brightness-90"
          : "cursor-pointer bg-fill text-text-primary hover:bg-fill-strong";

  const icon =
    status === "friends" ? (
      <UserCheckIcon width={14} height={14} className="shrink-0" />
    ) : status === "sent" ? (
      <ClockIcon width={14} height={14} className="shrink-0" />
    ) : status === "received" ? (
      <CheckIcon width={14} height={14} className="shrink-0" />
    ) : status === "none" ? (
      <UserPlusIcon width={14} height={14} className="shrink-0" />
    ) : null;

  const action =
    !icon || !label ? null : (
      <motion.button
        type="button"
        layout
        disabled={!interactive}
        aria-label={label}
        whileTap={interactive ? { scale: 0.95 } : undefined}
        transition={{
          layout: { duration: 0.24, ease: EASE },
          scale: { duration: 0.14, ease: EASE },
        }}
        onClick={
          interactive
            ? () => (status === "received" ? onAccept(id) : onAdd(id))
            : undefined
        }
        className={cn(VISITOR_PILL_CLASS, surfaceClass)}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={status}
            {...VISITOR_CONTENT_MOTION}
            className="inline-flex items-center gap-[6px] whitespace-nowrap"
          >
            {icon}
            <span>{label}</span>
          </motion.span>
        </AnimatePresence>
      </motion.button>
    );

  return (
    <RowFrame person={entry.user} onOpen={onOpen}>
      {action ? (
        <div onClick={stop} className="shrink-0">
          {action}
        </div>
      ) : null}
    </RowFrame>
  );
}
