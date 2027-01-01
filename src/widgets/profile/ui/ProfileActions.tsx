import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Edit2Fill, ShareForwardFill } from "@mingcute/react";
import DiscordFillIcon from "~icons/akar-icons/discord-fill";
import UserPlusIcon from "~icons/ph/user-plus-bold";
import UserCheckIcon from "~icons/ph/user-check-bold";
import UserMinusIcon from "~icons/ph/user-minus-bold";
import ClockIcon from "~icons/ph/clock-bold";
import CheckIcon from "~icons/ph/check-bold";
import XIcon from "~icons/ph/x-bold";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { formatFriendsSince } from "../lib/formatProfileStats";
import { ScrollableText, showToast, UserAvatar } from "@/shared/ui";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import type { FriendsTab } from "@/features/friends";
import type {
  ProfileFriends,
  ProfileFriendship,
  ProfileLinks,
} from "../model/types";

const PILL_CLASS =
  "inline-flex h-8 min-w-0 shrink-0 items-center gap-2 rounded-full border-0 px-3 text-label font-[600] transition-[background-color,transform] duration-150 ease-out";

const ACTION_PILL_CLASS = cn(
  PILL_CLASS,
  "cursor-pointer bg-fill text-text-primary hover:bg-fill-strong active:scale-[0.97] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-fill disabled:active:scale-100",
);

const PRIMARY_PILL_CLASS = cn(
  PILL_CLASS,
  "cursor-pointer bg-text-primary text-bg-primary hover:brightness-90 active:scale-[0.97]",
);

const PILL_ROW_CLASS = "flex max-w-full min-w-0 flex-nowrap justify-end gap-2";

const FRIEND_PREVIEW = 4;

const SWAP = {
  initial: { opacity: 0, scale: 0.85 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.85 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

function FriendsLine({
  friends,
  incoming,
  onOpen,
}: {
  friends?: ProfileFriends;
  incoming: number;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  const preview = (friends?.preview ?? []).slice(0, FRIEND_PREVIEW);
  const content = (
    <>
      {friends && friends.count > 0 ? (
        <span className="truncate leading-[22px] transition-colors duration-150 group-hover:text-text-primary">
          {t("profile.friends", { count: friends.count })}
        </span>
      ) : null}
      {preview.length > 0 ? (
        <span className="flex shrink-0 items-center">
          {preview.map((person, index) => (
            <UserAvatar
              key={person.username ?? index}
              user={person}
              size={22}
              className={cn(
                "rounded-full !bg-[#e6e6e8] dark:!bg-[#262629] ring-2 ring-[#eeeef1] dark:ring-[#161618]",
                index > 0 && "-ml-[7px]",
              )}
            />
          ))}
        </span>
      ) : null}
      <AnimatePresence initial={false}>
        {incoming > 0 ? (
          <motion.span
            key="requests"
            initial={{ width: 0, marginLeft: -8 }}
            animate={{ width: "auto", marginLeft: 0 }}
            exit={{ width: 0, marginLeft: -8 }}
            transition={{ duration: 0.28, ease: SWAP.transition.ease }}
            className="flex shrink-0 overflow-hidden rounded-full"
          >
            <span className="inline-flex h-[26px] shrink-0 items-center gap-[7px] rounded-full bg-[#FF3B30]/12 pr-2.5 pl-2 text-body font-[700] whitespace-nowrap text-[#FF3B30] dark:bg-[#FF453A]/15 dark:text-[#FF453A]">
              <span className="size-[7px] rounded-full bg-[#FF3B30] dark:bg-[#FF453A]" />
              {t("friends.requests_count", { count: incoming })}
            </span>
          </motion.span>
        ) : null}
      </AnimatePresence>
    </>
  );
  const className =
    "group flex h-[26px] min-w-0 items-center gap-2 text-label text-text-secondary";
  if (!onOpen) return <div className={className}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(className, "cursor-pointer border-0 bg-transparent p-0")}
    >
      {content}
    </button>
  );
}

interface ProfileActionsProps {
  links?: ProfileLinks;
  friends?: ProfileFriends;
  onShare?: () => void;
  friendship?: ProfileFriendship;
  onEdit?: () => void;
  incomingRequests?: number;
  onOpenFriends?: (tab: FriendsTab) => void;
}

export function ProfileActions({
  links,
  friends,
  onShare,
  friendship,
  onEdit,
  incomingRequests = 0,
  onOpenFriends,
}: ProfileActionsProps) {
  const { t } = useTranslation();
  const hasFriends = Boolean(friends && friends.count > 0);
  const showLine = hasFriends;
  const hasDiscord = Boolean(links?.discord);
  const shareCompact = hasFriends && (hasDiscord || Boolean(friendship));
  const slotCompact = hasFriends && hasDiscord;

  const requestsPill =
    !hasFriends && incomingRequests > 0 ? (
      <motion.button
        key="requests"
        type="button"
        {...SWAP}
        onClick={onOpenFriends ? () => onOpenFriends("requests") : undefined}
        className={cn(
          PILL_CLASS,
          "gap-[7px] bg-[#FF3B30]/12 pr-3 pl-2.5 text-[#FF3B30] hover:bg-[#FF3B30]/18 active:scale-[0.97] dark:bg-[#FF453A]/15 dark:text-[#FF453A] dark:hover:bg-[#FF453A]/22",
          onOpenFriends ? "cursor-pointer" : "cursor-default",
        )}
      >
        <span className="size-[7px] shrink-0 rounded-full bg-[#FF3B30] dark:bg-[#FF453A]" />
        <span className="truncate">
          {t("friends.requests_count", { count: incomingRequests })}
        </span>
      </motion.button>
    ) : null;

  const discord = links?.discord ? (
    <SocialPill
      icon={<DiscordFillIcon width={15} height={15} />}
      label={links.discord}
      copyValue={links.discord.replace(/^@/, "")}
    />
  ) : null;
  const share = (
    <button
      type="button"
      disabled={!onShare}
      onClick={onShare}
      aria-label={t("profile.share")}
      title={t("profile.share")}
      className={cn(
        ACTION_PILL_CLASS,
        shareCompact
          ? "w-8 justify-center px-0"
          : "@max-[700px]:w-8 @max-[700px]:justify-center @max-[700px]:px-0",
      )}
    >
      <ShareForwardFill size={15} className="shrink-0" />
      {shareCompact ? null : (
        <span className="truncate @max-[700px]:hidden">
          {t("profile.share")}
        </span>
      )}
    </button>
  );
  const main = onEdit ? (
    <button
      type="button"
      onClick={onEdit}
      aria-label={t("profile.edit_profile")}
      title={hasFriends ? t("profile.edit_profile") : undefined}
      className={cn(ACTION_PILL_CLASS, hasFriends && "w-8 justify-center px-0")}
    >
      <Edit2Fill size={15} className="shrink-0" />
      {hasFriends ? null : (
        <span className="truncate">{t("profile.edit_profile")}</span>
      )}
    </button>
  ) : friendship ? (
    <span className="relative inline-flex shrink-0 justify-end">
      <AnimatePresence initial={false} mode="popLayout" anchorX="right">
        <motion.span
          key={friendship.status}
          {...SWAP}
          className="inline-flex gap-2"
        >
          <FriendshipSlot friendship={friendship} compact={slotCompact} />
        </motion.span>
      </AnimatePresence>
    </span>
  ) : null;
  const social = (
    <motion.span
      key="social"
      {...SWAP}
      layout="position"
      layoutDependency={friendship?.status}
      className="flex min-w-0 gap-2"
    >
      {discord}
      {share}
    </motion.span>
  );

  return (
    <div
      className={cn(
        "relative flex max-w-[444px] min-w-0 flex-col items-end",
        showLine ? "gap-2.5" : "gap-2",
      )}
    >
      <AnimatePresence initial={false} mode="popLayout" anchorX="right">
        {showLine ? (
          <motion.div key="friends" {...SWAP} className="min-w-0 max-w-full">
            <FriendsLine
              friends={friends}
              incoming={incomingRequests}
              onOpen={
                onOpenFriends
                  ? () =>
                      onOpenFriends(
                        incomingRequests > 0 ? "requests" : "friends",
                      )
                  : undefined
              }
            />
          </motion.div>
        ) : (
          <motion.div key="social" {...SWAP} className={PILL_ROW_CLASS}>
            {discord}
            {share}
          </motion.div>
        )}
      </AnimatePresence>
      {hasFriends || requestsPill || main ? (
        <div className={PILL_ROW_CLASS}>
          <AnimatePresence initial={false} mode="popLayout" anchorX="right">
            {requestsPill}
            {hasFriends ? social : null}
          </AnimatePresence>
          {main}
        </div>
      ) : null}
    </div>
  );
}

function FriendshipSlot({
  friendship,
  compact,
}: {
  friendship: ProfileFriendship;
  compact: boolean;
}) {
  const { t, locale } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const iconOnly = compact && "w-8 justify-center px-0";
  const label = (text: string) =>
    compact ? null : <span className="truncate">{text}</span>;

  if (friendship.status === "none") {
    return (
      <button
        type="button"
        onClick={friendship.onAdd}
        aria-label={t("profile.add_friend")}
        title={compact ? t("profile.add_friend") : undefined}
        className={cn(PRIMARY_PILL_CLASS, iconOnly)}
      >
        <UserPlusIcon width={15} height={15} className="shrink-0" />
        {label(t("profile.add_friend"))}
      </button>
    );
  }

  if (friendship.status === "sent") {
    return (
      <button
        type="button"
        onClick={friendship.onCancel}
        aria-label={t("profile.request_sent")}
        title={t("profile.request_cancel")}
        className={cn(ACTION_PILL_CLASS, "text-text-secondary", iconOnly)}
      >
        <ClockIcon width={15} height={15} className="shrink-0" />
        {label(t("profile.request_sent"))}
      </button>
    );
  }

  if (friendship.status === "received") {
    return (
      <>
        <button
          type="button"
          onClick={friendship.onAccept}
          aria-label={t("profile.request_accept")}
          title={compact ? t("profile.request_accept") : undefined}
          className={cn(PRIMARY_PILL_CLASS, iconOnly)}
        >
          <CheckIcon width={15} height={15} className="shrink-0" />
          {label(t("profile.request_accept"))}
        </button>
        <button
          type="button"
          onClick={friendship.onDecline}
          aria-label={t("profile.request_decline")}
          title={t("profile.request_decline")}
          className={cn(ACTION_PILL_CLASS, "w-8 justify-center px-0")}
        >
          <XIcon width={13} height={13} className="shrink-0" />
        </button>
      </>
    );
  }

  const since = formatFriendsSince(friendship.since, locale);
  return (
    <DropdownMenu
      open={menuOpen}
      onOpenChange={setMenuOpen}
      align="end"
      items={[
        {
          id: "remove",
          label: t("profile.friend_remove"),
          icon: <UserMinusIcon width={15} height={15} />,
          onClick: friendship.onRemove,
        },
      ]}
      trigger={
        <button
          type="button"
          aria-label={t("profile.friend_status")}
          title={
            menuOpen
              ? undefined
              : since
                ? t("profile.friend_since", { date: since })
                : t("profile.friend_status")
          }
          className={cn(ACTION_PILL_CLASS, iconOnly)}
        >
          <UserCheckIcon
            width={15}
            height={15}
            className="shrink-0 text-emerald-400"
          />
          {label(t("profile.friend_status"))}
        </button>
      }
    />
  );
}

function SocialPill({
  icon,
  label,
  copyValue,
}: {
  icon: ReactNode;
  label: string;
  copyValue: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = () => {
    if (!navigator.clipboard) return;
    void navigator.clipboard
      .writeText(copyValue)
      .then(() => {
        showToast(t("profile.copied"), "checkmark");
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };
  return (
    <button
      type="button"
      onClick={copy}
      title={label}
      className={cn(
        ACTION_PILL_CLASS,
        "relative min-w-24 max-w-[200px] shrink justify-center overflow-hidden",
      )}
    >
      {/* invisible sizer keeps the pill width fixed while swapping to the check */}
      <span aria-hidden className="invisible flex min-w-0 items-center gap-2">
        <span className="flex size-[15px] shrink-0 items-center justify-center">
          {icon}
        </span>
        <span className="truncate">{label}</span>
      </span>
      <AnimatePresence initial={false}>
        {copied ? (
          <motion.span
            key="check"
            initial={{ y: 30, opacity: 0, filter: "blur(3px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -12, opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex items-center justify-center text-emerald-500 dark:text-emerald-400"
          >
            <CheckIcon width={15} height={15} />
          </motion.span>
        ) : (
          <motion.span
            key="label"
            initial={{ y: 30, opacity: 0, filter: "blur(3px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -12, opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex min-w-0 items-center justify-center gap-2 px-3"
          >
            <span className="flex size-[15px] shrink-0 items-center justify-center">
              {icon}
            </span>
            <ScrollableText text={label} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
