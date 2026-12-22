import { useEffect } from "react";
import {
  getAuthSession,
  subscribeAuthSession,
} from "@/shared/api/auth-session";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { useFriendsStore } from "@/features/friends";
import { useNotificationsStore } from "@/features/notifications";
import { useRoomsStore } from "@/features/rooms";
import { bindRoomSpeedPitch } from "./roomSpeedPitch";
import { useRoomPlayback } from "./useRoomPlayback";
import { useSharesStore } from "@/features/share";
import { playbackLink, startPlaybackLink } from "@/shared/playback/link";
import { NowPlayingReporter } from "@/shared/realtime/nowPlayingReporter";
import { realtimeClient, sync } from "@/shared/realtime/realtime";
import { bindSyncAdapters } from "./syncAdapters";

export function useRealtimeSync(): void {
  useEffect(
    () =>
      bindRoomSpeedPitch(
        useRoomsStore,
        realtimeClient,
        () => getAuthSession()?.user.id ?? null,
      ),
    [],
  );
  useRoomPlayback();
  useEffect(() => bindSyncAdapters(sync), []);
  useEffect(() => startPlaybackLink(), []);
  useEffect(() => {
    const follow = () =>
      playbackLink.suspend(useRoomsStore.getState().room !== null);
    follow();
    return useRoomsStore.subscribe(follow);
  }, []);

  useEffect(() => {
    let userId = getAuthSession()?.user.id ?? null;
    realtimeClient.start();

    const follow = () => {
      const next = getAuthSession()?.user.id ?? null;
      if (next !== userId) {
        userId = next;
        useNotificationsStore.getState().reset();
        useSharesStore.getState().reset();
        useRoomsStore.getState().reset();
        sync.reset();
        playbackLink.reset();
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
    const stopFollowing = subscribeAuthSession(follow);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopFollowing();
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", onVisible);
      realtimeClient.stop();
    };
  }, []);

  useEffect(() => {
    const reporter = new NowPlayingReporter({
      update: (input) => realtimeClient.request("np.update", input),
      clear: () => realtimeClient.request("np.clear", {}),
    });
    const sample = () => {
      const state = playerEngine.getSnapshot();
      reporter.sample({
        trackId: playbackLink.remote ? null : (state.currentTrack?.id ?? null),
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
