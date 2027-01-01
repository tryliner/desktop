import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/shared/api";
import type { DiscordConnection } from "@/shared/contracts";
import { useAuthStore } from "@/entities/session";
import { useDiscordLinkStore } from "../store/discordLinkStore";

const POLL_MS = 2_000;
const WAIT_LIMIT_MS = 10 * 60_000;

export type DiscordConnectionError = "not_configured" | "timeout" | "failed";

export interface DiscordConnectionState {
  signedIn: boolean;
  loading: boolean;
  connection: DiscordConnection | null;
  waiting: boolean;
  busy: boolean;
  error: DiscordConnectionError | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  cancel: () => void;
}

function useSignedInUserId(): string | null {
  return useAuthStore((state) =>
    state.status === "authenticated" ? (state.user?.id ?? null) : null,
  );
}

export function useDiscordConnection(): DiscordConnectionState {
  const userId = useSignedInUserId();
  const mine = useDiscordLinkStore((state) => state.userId === userId);
  const connection = useDiscordLinkStore((state) =>
    state.userId === userId ? state.connection : null,
  );
  const checked = useDiscordLinkStore((state) =>
    state.userId === userId ? state.checked : false,
  );
  const setConnection = useDiscordLinkStore((state) => state.setConnection);
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DiscordConnectionError | null>(null);
  const waitStarted = useRef(0);

  const refresh = useCallback(async () => {
    if (!userId) return null;
    const profile = await api.getMyProfile();
    setConnection(userId, profile.identity.discord);
    return profile.identity.discord;
  }, [userId, setConnection]);

  useEffect(() => {
    if (!userId) return;
    void refresh().catch(() => undefined);
  }, [userId, refresh]);

  useEffect(() => {
    if (!waiting) return;
    const check = () => {
      if (Date.now() - waitStarted.current > WAIT_LIMIT_MS) {
        setWaiting(false);
        setError("timeout");
        return;
      }
      void refresh()
        .then((found) => {
          if (found) setWaiting(false);
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(check, POLL_MS);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [waiting, refresh]);

  const connect = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const { authorizeUrl } = await api.connectAccount("discord");
      waitStarted.current = Date.now();
      window.open(authorizeUrl, "_blank", "noopener,noreferrer");
      setWaiting(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "PROVIDER_NOT_CONFIGURED"
          ? "not_configured"
          : "failed",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await api.disconnectAccount("discord");
      setConnection(userId, null);
      setWaiting(false);
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  }, [userId, setConnection]);

  const cancel = useCallback(() => {
    setWaiting(false);
    setError(null);
  }, []);

  return {
    signedIn: userId !== null,
    loading: userId !== null && !(mine && checked),
    connection,
    waiting,
    busy,
    error,
    connect,
    disconnect,
    cancel,
  };
}
