import { useEffect, useRef } from "react";
import { useTranslation } from "@/languages";
import { TOAST_PERSISTENT, UserAvatar, useToast } from "@/shared/ui";
import { requestOpenProfile } from "@/shared/utils/openProfile";
import { personName, useFriendsStore } from "@/features/friends";
import { useNotificationsStore } from "../store/notificationsStore";

const toastId = (id: string) => `notification:${id}`;

/**
 * Puts the unread notifications into the app's toast deck as ordinary toasts that never time out.
 * Closing one (a swipe up, or Accept on a friend request) reads it; a notification read elsewhere
 * leaves the deck too.
 */
export function NotificationToastBridge() {
  const { t } = useTranslation();
  const { toast, dismiss } = useToast();
  const items = useNotificationsStore((state) => state.items);
  const incoming = useFriendsStore((state) => state.incoming);
  const requestsStatus = useFriendsStore((state) => state.requestsStatus);
  const shown = useRef(new Set<string>());

  useEffect(() => {
    if (requestsStatus === "loading") return;
    const { close } = useNotificationsStore.getState();
    const { accept } = useFriendsStore.getState();
    const current = new Set(items.map((item) => item.id));
    for (const id of shown.current) {
      if (current.has(id)) continue;
      dismiss(toastId(id));
      shown.current.delete(id);
    }

    // oldest first, so the newest ends on top of the deck
    for (const notification of [...items].reverse()) {
      const { actor } = notification;
      const pending =
        notification.kind === "friend_request" &&
        incoming.some(
          (item) => item.entry.user.id === actor.id && !item.accepted,
        );

      const profileRef = actor.username || actor.id;

      toast(personName(actor) || t("notifications.someone"), {
        id: toastId(notification.id),
        duration: TOAST_PERSISTENT,
        icon: <UserAvatar user={actor} size={20} className="border-0" />,
        description:
          notification.kind === "friend_request"
            ? t("notifications.request_line")
            : t("notifications.accepted_line"),
        onClick: profileRef ? () => requestOpenProfile(profileRef) : undefined,
        action: pending
          ? {
              label: t("friends.accept"),
              onClick: () => void accept(actor.id),
            }
          : undefined,
        onDismiss: () => void close(notification.id),
      });
      shown.current.add(notification.id);
    }
  }, [items, incoming, requestsStatus, t, toast, dismiss]);

  return null;
}
