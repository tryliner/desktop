import { useSyncExternalStore } from "react";
import { api, getAuthSession, subscribeAuthSession } from "@/shared/api";
import { freshFor, useCachedResource } from "@/shared/cache/useCachedResource";

const WRAPPED_POLICY = {
  isFresh: freshFor(60 * 60_000),
  sessionOnly: true,
};

const owner = () => getAuthSession()?.user.id ?? "";

export function useWrappedReport() {
  const userId = useSyncExternalStore(subscribeAuthSession, owner, owner);
  const { data } = useCachedResource(
    `wrapped:${userId}`,
    () => api.getWrapped(Intl.DateTimeFormat().resolvedOptions().timeZone),
    WRAPPED_POLICY,
  );
  return userId ? data : undefined;
}
