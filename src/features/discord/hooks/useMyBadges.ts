import { useEffect } from "react";
import { api } from "@/shared/api";
import type { ProfileBadge } from "@/shared/contracts";
import { useAuthStore } from "@/entities/session";
import { useDiscordLinkStore } from "../store/discordLinkStore";

const NO_BADGES: ProfileBadge[] = [];

export function useMyBadges(refreshKey?: unknown): ProfileBadge[] {
  const userId = useAuthStore((state) =>
    state.status === "authenticated" ? (state.user?.id ?? null) : null,
  );
  const badges = useDiscordLinkStore((state) =>
    state.userId === userId ? state.badges : NO_BADGES,
  );
  const setBadges = useDiscordLinkStore((state) => state.setBadges);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    api
      .getProfile(userId)
      .then((view) => {
        if (alive) setBadges(userId, view.user.badges ?? []);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId, refreshKey, setBadges]);

  return badges;
}
