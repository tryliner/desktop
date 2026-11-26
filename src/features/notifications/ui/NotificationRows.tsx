import { motion } from "framer-motion";
import { CloseLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { ScrollableText, UserAvatar } from "@/shared/ui";
import type { Notification } from "@/shared/contracts";
import {
  IncomingRow,
  formatAgo,
  personName,
  useFriendsStore,
} from "@/features/friends";

const ROW_CLASS =
  "group relative flex min-h-14 shrink-0 items-center gap-3 rounded-item px-2 py-1.5 transition-colors duration-150 hover:bg-fill-subtle";

interface NotificationRowProps {
  notification: Notification;
  /** it was unread when the panel opened: keeps its dot while the panel stays open */
  fresh: boolean;
  onOpenProfile: (username: string) => void;
  onDismiss: (id: string) => void;
}

/**
 * One notification. A friend request that is still open is the friends list's own row, with Accept
 * and Decline; an answered one says what came of it. An accepted request is a plain line.
 */
export function NotificationRow({
  notification,
  fresh,
  onOpenProfile,
  onDismiss,
}: NotificationRowProps) {
  const { t, locale } = useTranslation();
  const incoming = useFriendsStore((state) =>
    state.incoming.find((item) => item.entry.user.id === notification.actor.id),
  );
  const accept = useFriendsStore((state) => state.accept);
  const decline = useFriendsStore((state) => state.decline);
  const { actor } = notification;
  const open = () => {
    if (actor.username) onOpenProfile(actor.username);
  };

  if (
    notification.kind === "friend_request" &&
    incoming &&
    !incoming.accepted
  ) {
    return (
      <IncomingRow
        entry={incoming.entry}
        onAccept={(id) => void accept(id)}
        onDecline={(id) => void decline(id)}
        onOpen={open}
      />
    );
  }

  const answered = notification.kind === "friend_request";
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={open}
      className={cn(ROW_CLASS, actor.username && "cursor-pointer")}
    >
      <UserAvatar
        user={actor}
        size={40}
        className="shrink-0 border-0 bg-bg-panel"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <ScrollableText
          text={personName(actor)}
          className="text-title leading-tight font-[600] text-text-primary"
        />
        <span className="truncate text-body leading-tight font-[500] text-text-tertiary">
          {t(
            answered
              ? "notifications.request_answered"
              : "notifications.accepted_line",
          )}
        </span>
      </div>
      <span className="shrink-0 text-caption font-[500] text-text-tertiary transition-opacity duration-150 group-hover:opacity-0">
        {formatAgo(notification.createdAt, locale, t("friends.just_now"))}
      </span>
      <button
        type="button"
        aria-label={t("notifications.dismiss")}
        onClick={(event) => {
          event.stopPropagation();
          onDismiss(notification.id);
        }}
        className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-text-tertiary opacity-0 transition-[opacity,color] duration-150 group-hover:opacity-100 hover:text-text-primary"
      >
        <CloseLine size={16} />
      </button>
      {fresh ? (
        <span
          aria-hidden
          className="absolute top-2 left-0.5 size-1.5 rounded-full bg-accent"
        />
      ) : null}
    </motion.div>
  );
}
