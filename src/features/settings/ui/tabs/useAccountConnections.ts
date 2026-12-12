import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  ApiError,
  type AccountConnection,
  type ConnectionProvider,
} from "@/shared/api";
import { useAuthStore } from "@/entities/session";
import {
  useAccountCacheStore,
  useCachedAccount,
} from "../../store/accountCacheStore";

const POLL_MS = 2_000;
const WAIT_LIMIT_MS = 10 * 60_000;

export type ConnectionError =
  "not_configured" | "last_method" | "timeout" | "failed";

export function useAccountConnections() {
  const userId = useAuthStore((state) => state.user?.id);
  const items: AccountConnection[] | null = useCachedAccount(
    userId,
    "connections",
  );
  const setConnections = useAccountCacheStore((state) => state.setConnections);
  const [waitingFor, setWaitingFor] = useState<ConnectionProvider | null>(null);
  const [busy, setBusy] = useState<ConnectionProvider | null>(null);
  const [error, setError] = useState<{
    provider: ConnectionProvider;
    kind: ConnectionError;
  } | null>(null);
  const waitStarted = useRef(0);

  const reload = useCallback(async () => {
    if (!userId) return null;
    try {
      const answer = await api.fetchConnections();
      setConnections(userId, answer.items);
      return answer.items;
    } catch {
      return null;
    }
  }, [userId, setConnections]);

  useEffect(() => {
    void reload();
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  useEffect(() => {
    if (!waitingFor) return;
    const timer = window.setInterval(() => {
      if (Date.now() - waitStarted.current > WAIT_LIMIT_MS) {
        setWaitingFor(null);
        setError({ provider: waitingFor, kind: "timeout" });
        return;
      }
      void reload().then((next) => {
        if (next?.find((item) => item.provider === waitingFor)?.account) {
          setWaitingFor(null);
        }
      });
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [waitingFor, reload]);

  const connect = useCallback(async (provider: ConnectionProvider) => {
    setBusy(provider);
    setError(null);
    try {
      const { authorizeUrl } = await api.connectAccount(provider);
      waitStarted.current = Date.now();
      window.open(authorizeUrl, "_blank", "noopener,noreferrer");
      setWaitingFor(provider);
    } catch (err) {
      setError({
        provider,
        kind:
          err instanceof ApiError && err.code === "PROVIDER_NOT_CONFIGURED"
            ? "not_configured"
            : "failed",
      });
    } finally {
      setBusy(null);
    }
  }, []);

  const disconnect = useCallback(
    async (provider: ConnectionProvider) => {
      setBusy(provider);
      setError(null);
      try {
        await api.disconnectAccount(provider);
        await reload();
      } catch (err) {
        setError({
          provider,
          kind:
            err instanceof ApiError && err.code === "LAST_SIGN_IN_METHOD"
              ? "last_method"
              : "failed",
        });
      } finally {
        setBusy(null);
      }
    },
    [reload],
  );

  const cancel = useCallback(() => {
    setWaitingFor(null);
    setError(null);
  }, []);

  return {
    items,
    waitingFor,
    busy,
    error,
    connect,
    disconnect,
    cancel,
    reload,
  };
}
