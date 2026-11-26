import type { Notification } from "@/shared/contracts";

// more than this many missed notifications become one toast
export const BACKLOG_TOAST_LIMIT = 3;

const SEEN_KEY = "liner_notifications_toasted";

/** The newest notification this desktop already showed as a toast, per account (ISO time). */
export function readToastedUpTo(userId: string): string | null {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Record<
      string,
      unknown
    >;
    const value = all[userId];
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

export function writeToastedUpTo(userId: string, createdAt: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Record<
      string,
      unknown
    >;
    const current = all[userId];
    if (typeof current === "string" && current >= createdAt) return;
    localStorage.setItem(
      SEEN_KEY,
      JSON.stringify({ ...all, [userId]: createdAt }),
    );
  } catch {
    // storage unavailable: the next start may repeat a toast, nothing worse
  }
}

export type ToastPlan =
  | { kind: "each"; items: Notification[] }
  | { kind: "summary"; count: number; items: Notification[] }
  | { kind: "none" };

/**
 * What to say about notifications that arrived while the app was closed: the unread ones newer
 * than the last toast, oldest first, one toast each or a single summary when there are many.
 */
export function planBacklogToasts(
  items: Notification[],
  toastedUpTo: string | null,
): ToastPlan {
  const missed = items
    .filter(
      (item) =>
        item.readAt === null &&
        (toastedUpTo === null || item.createdAt > toastedUpTo),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (missed.length === 0) return { kind: "none" };
  if (missed.length > BACKLOG_TOAST_LIMIT) {
    return { kind: "summary", count: missed.length, items: missed };
  }
  return { kind: "each", items: missed };
}

/** The locale key of a notification's toast text; `{name}` is the person who did it. */
export function notificationTextKey(kind: Notification["kind"]): string {
  return kind === "friend_request"
    ? "notifications.friend_request"
    : "notifications.friend_accepted";
}

/** The name a toast calls the person by. */
export function actorName(
  notification: Notification,
  fallback: string,
): string {
  const { displayName, username } = notification.actor;
  return displayName?.trim() || (username ? `@${username}` : fallback);
}
