import { useCallback, useEffect, useRef, useState } from "react";
import { api, type PublicProfileSearchItem } from "@/shared/api";

export interface UseSearchProfilesOptions {
  enabled?: boolean;
  limit?: number;
  debounceMs?: number;
}

export interface UseSearchProfilesResult {
  profiles: PublicProfileSearchItem[];
  loading: boolean;
  hasLoaded: boolean;
  error: Error | null;
  runNow: () => void;
}

export function useSearchProfiles(
  query: string,
  options: UseSearchProfilesOptions = {},
): UseSearchProfilesResult {
  const { enabled = true, limit = 20, debounceMs = 250 } = options;
  const [profiles, setProfiles] = useState<PublicProfileSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const latestRequestIdRef = useRef(0);
  const lastFetchedQueryRef = useRef("");
  const trimmed = query.trim();
  const shouldRunSearch = enabled && trimmed.length >= 2;

  const runRequest = useCallback(
    async (requestId: number, q: string) => {
      setLoading(true);
      try {
        const res = await api.searchProfiles(q, limit);
        if (requestId !== latestRequestIdRef.current) return;
        setProfiles(res.items ?? []);
        setError(null);
        lastFetchedQueryRef.current = q;
        setHasLoaded(true);
      } catch (err) {
        if (requestId !== latestRequestIdRef.current) return;
        setProfiles([]);
        setError(err instanceof Error ? err : new Error(String(err)));
        setHasLoaded(true);
      } finally {
        if (requestId === latestRequestIdRef.current) setLoading(false);
      }
    },
    [limit],
  );

  useEffect(() => {
    if (trimmed.length < 2) {
      latestRequestIdRef.current += 1;
      setProfiles([]);
      setHasLoaded(false);
      setLoading(false);
      setError(null);
      lastFetchedQueryRef.current = "";
      return;
    }

    if (!enabled) return;

    if (lastFetchedQueryRef.current === trimmed && profiles.length > 0) {
      setLoading(false);
      setHasLoaded(true);
      return;
    }

    setLoading(true);
    const requestId = ++latestRequestIdRef.current;
    const timer = setTimeout(() => {
      if (lastFetchedQueryRef.current === trimmed && profiles.length > 0) {
        setLoading(false);
        setHasLoaded(true);
        return;
      }
      void runRequest(requestId, trimmed);
    }, debounceMs);

    return () => {
      clearTimeout(timer);
    };
  }, [debounceMs, enabled, profiles.length, runRequest, trimmed]);

  const runNow = useCallback(() => {
    if (!shouldRunSearch) return;
    const requestId = ++latestRequestIdRef.current;
    void runRequest(requestId, trimmed);
  }, [runRequest, shouldRunSearch, trimmed]);

  return { profiles, loading, hasLoaded, error, runNow };
}
