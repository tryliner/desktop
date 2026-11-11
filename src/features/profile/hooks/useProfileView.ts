import { useCallback } from "react";
import {
  freshFor,
  revalidateResource,
  useCachedResource,
} from "@/shared/cache/useCachedResource";
import type { ProfileView } from "../model/modules";
import { useAuthStore } from "@/features/auth/store/authStore";
import { normalizeView } from "../lib/normalizeView";
import { PROFILE_CACHE_PREFIX, profileSource } from "../lib/profileSource";

const FRESH_MS = 30_000;

export function useProfileView(profileRef: string | null) {
  const viewerId = useAuthStore((state) => state.user?.id ?? "signed-out");
  const key = `${PROFILE_CACHE_PREFIX}:view:${viewerId}:${profileRef ?? "none"}`;

  const load = useCallback(async (): Promise<ProfileView> => {
    if (!profileRef) throw new Error("no profile to load");
    return normalizeView(await profileSource.getProfile(profileRef));
  }, [profileRef]);

  const { data } = useCachedResource(key, load, {
    isFresh: freshFor(FRESH_MS),
    revalidateOnFocus: true,
  });

  const reload = useCallback(
    () => revalidateResource(key, load, { force: true }),
    [key, load],
  );

  return { view: profileRef && data ? data : null, reload };
}
