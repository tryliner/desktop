import { useEffect } from "react";
import { api } from "@/shared/api";
import { useAuthStore } from "@/entities/session";
import { useDiscordLinkStore } from "../store/discordLinkStore";

const WARMUP_DELAY_MS = 4_000;

export function useDiscordLinkWarmup(): void {
  const userId = useAuthStore((state) =>
    state.status === "authenticated" ? (state.user?.id ?? null) : null,
  );

  useEffect(() => {
    if (!userId) return;
    const { setConnection, setBadges } = useDiscordLinkStore.getState();
    const timer = window.setTimeout(() => {
      void api
        .getMyProfile()
        .then((profile) => {
          setConnection(userId, profile.identity.discord);
          if (!profile.identity.discord) return;
          return api
            .getProfile(userId)
            .then((view) => setBadges(userId, view.user.badges ?? []));
        })
        .catch(() => undefined);
    }, WARMUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [userId]);
}
