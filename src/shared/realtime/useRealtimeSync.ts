import { useEffect, useRef } from "react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import { getAuthSession } from "@/shared/api/auth-session";
import type { Notification } from "@/shared/contracts";
import { playerEngine } from "@/features/player/engine/playerEngine";
import { useFriendsStore } from "@/features/friends/store/useFriendsStore";
import { showToast } from "@/shared/ui/Toast";
import {
  actorName,
  notificationTextKey,
  planBacklogToasts,
  readToastedUpTo,
  writeToastedUpTo,
} from "./notificationToasts";
import { NowPlayingReporter } from "./nowPlayingReporter";
import { realtimeClient } from "./realtime";

const BACKLOG_PAGE = 30;

/**
 * Keeps the realtime socket for the signed-in user (it also makes them online), sends what is
 * playing, and turns notifications into toasts: live ones as they arrive, and on every sign-in of
 * the socket the ones that came while the app was closed.
 */
export function useRealtimeSync(): void {
  const { t } = useTranslation();
  const translate = useRef(t);
  translate.current = t;

  // the socket follows the session: sign in opens it, sign out and another account restart it
  useEffect(() => {
    let userId = getAuthSession()?.user.id ?? null;
    realtimeClient.start();

    const follow = () => {
      const next = getAuthSession()?.user.id ?? null;
      if (next !== userId) {
        userId = next;
        realtimeClient.stop();
        if (next) realtimeClient.start();
        return;
      }
      realtimeClient.nudge();
    };
    const wake = () => realtimeClient.nudge();
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    window.addEventListener("auth:changed", follow);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("auth:changed", follow);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", onVisible);
      realtimeClient.stop();
    };
  }, []);

  // what is playing
  useEffect(() => {
    const reporter = new NowPlayingReporter({
      update: (input) => realtimeClient.request("np.update", input),
      clear: () => realtimeClient.request("np.clear", {}),
    });
    const sample = () => {
      const state = playerEngine.getSnapshot();
      reporter.sample({
        trackId: state.currentTrack?.id ?? null,
        status: state.status,
        positionMs: state.positionMs,
      });
    };
    const offOpen = realtimeClient.onOpen(() => {
      reporter.resend();
      sample();
    });
    const offPlayer = playerEngine.subscribe(sample);
    sample();
    return () => {
      offOpen();
      offPlayer();
      reporter.dispose();
    };
  }, []);

  // notifications
  useEffect(() => {
    const toasted = new Set<string>();

    const say = (notification: Notification) => {
      if (toasted.has(notification.id)) return;
      toasted.add(notification.id);
      const name = actorName(
        notification,
        translate.current("notifications.someone"),
      );
      showToast(
        translate.current(notificationTextKey(notification.kind), { name }),
        "info",
      );
    };

    const remember = (userId: string | undefined, createdAt: string) => {
      if (userId) writeToastedUpTo(userId, createdAt);
    };

    const catchUp = async () => {
      const userId = getAuthSession()?.user.id;
      if (!userId) return;
      try {
        const page = await api.listNotifications({ limit: BACKLOG_PAGE });
        const plan = planBacklogToasts(page.items, readToastedUpTo(userId));
        if (plan.kind === "none") return;
        if (plan.kind === "summary") {
          showToast(
            translate.current("notifications.summary", { count: plan.count }),
            "info",
          );
          for (const item of plan.items) toasted.add(item.id);
        } else {
          for (const item of plan.items) say(item);
        }
        const newest = plan.items[plan.items.length - 1];
        if (newest) remember(userId, newest.createdAt);
        void useFriendsStore.getState().load();
      } catch {
        // offline or signed out: the next sign-in of the socket asks again
      }
    };

    const offOpen = realtimeClient.onOpen(() => void catchUp());
    const offNew = realtimeClient.on("notification.new", ({ notification }) => {
      say(notification);
      remember(getAuthSession()?.user.id, notification.createdAt);
      // a request or an accepted request changes the lists the friends modal shows
      void useFriendsStore.getState().load();
    });
    return () => {
      offOpen();
      offNew();
    };
  }, []);
}
