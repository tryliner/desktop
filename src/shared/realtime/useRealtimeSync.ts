import { useEffect } from "react";
import { getAuthSession } from "@/shared/api/auth-session";
import { playerEngine } from "@/features/player/engine/playerEngine";
import { useFriendsStore } from "@/features/friends/store/useFriendsStore";
import { useNotificationsStore } from "@/features/notifications/store/notificationsStore";
import { useSharesStore } from "@/features/share/store/sharesStore";
import { NowPlayingReporter } from "./nowPlayingReporter";
import { realtimeClient } from "./realtime";

/**
 * Keeps the realtime socket for the signed-in user (it also makes them online), sends what is
 * playing, and feeds the notification toasts: live ones as they arrive, and on every open of the
 * socket the unread ones that came while the app was closed.
 */
export function useRealtimeSync(): void {
  // the socket follows the session: sign in opens it, sign out and another account restart it
  useEffect(() => {
    let userId = getAuthSession()?.user.id ?? null;
    realtimeClient.start();

    const follow = () => {
      const next = getAuthSession()?.user.id ?? null;
      if (next !== userId) {
        userId = next;
        useNotificationsStore.getState().reset();
        useSharesStore.getState().reset();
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

  // notifications: the unread ones are toasts until closed (NotificationToasts shows them)
  useEffect(() => {
    const catchUp = async () => {
      if (!getAuthSession()?.user.id) return;
      await Promise.all([
        useFriendsStore.getState().load(),
        useNotificationsStore.getState().load(),
        useSharesStore.getState().load(),
      ]);
    };

    const offOpen = realtimeClient.onOpen(() => void catchUp());
    const offNew = realtimeClient.on(
      "notification.new",
      async ({ notification, unreadCount }) => {
        if (notification.kind === "friend_request") {
          await useFriendsStore.getState().load();
        } else {
          void useFriendsStore.getState().load();
        }
        useNotificationsStore.getState().receive(notification, unreadCount);
      },
    );
    const offShare = realtimeClient.on("share.new", ({ share }) =>
      useSharesStore.getState().receive(share),
    );
    return () => {
      offOpen();
      offNew();
      offShare();
    };
  }, []);
}
