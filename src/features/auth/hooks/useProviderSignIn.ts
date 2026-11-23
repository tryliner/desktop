import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type ConnectionProvider } from "@/shared/api";
import type { AuthTokens } from "@/shared/contracts";
import { useAuthStore } from "../store/authStore";

const POLL_MS = 2_000;
const WAIT_LIMIT_MS = 10 * 60_000;

export type ProviderSignInError =
  | "cancelled"
  | "expired"
  | "failed"
  | "not_configured"
  | "blocked"
  | "offline"
  | "beta_required"
  | "beta_discord_only";

interface Attempt {
  provider: ConnectionProvider;
  attemptId: string;
  secret: string;
  startedAt: number;
}

export interface PendingLink {
  provider: ConnectionProvider;
  email: string;
  hasPassword: boolean;
  canTakeOver: boolean;
}

export interface PendingSignUp {
  provider: ConnectionProvider;
  emailHint: string | null;
}

function randomSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function errorOf(error: unknown): ProviderSignInError {
  if (!(error instanceof ApiError)) return "offline";
  if (error.status === 0) return "offline";
  if (error.code === "PROVIDER_NOT_CONFIGURED") return "not_configured";
  if (error.code === "ACCOUNT_BLOCKED") return "blocked";
  if (error.code === "BETA_DISCORD_ONLY") return "beta_discord_only";
  if (error.code === "BETA_REQUIRED") return "beta_required";
  return "failed";
}

export function useProviderSignIn(onSignedIn: () => void) {
  const acceptTokens = useAuthStore((state) => state.acceptTokens);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [link, setLink] = useState<PendingLink | null>(null);
  const [signUp, setSignUp] = useState<PendingSignUp | null>(null);
  const [starting, setStarting] = useState<ConnectionProvider | null>(null);
  const [error, setError] = useState<ProviderSignInError | null>(null);
  const checking = useRef(false);
  const signedIn = useRef(onSignedIn);
  signedIn.current = onSignedIn;

  const finish = useCallback(
    (tokens: AuthTokens) => {
      setAttempt(null);
      setLink(null);
      setSignUp(null);
      acceptTokens(tokens);
      signedIn.current();
    },
    [acceptTokens],
  );

  useEffect(() => {
    if (!attempt || link || signUp) return;
    const check = async () => {
      if (checking.current) return;
      if (Date.now() - attempt.startedAt > WAIT_LIMIT_MS) {
        setAttempt(null);
        setError("expired");
        return;
      }
      checking.current = true;
      try {
        const result = await api.claimProviderSignIn(
          attempt.attemptId,
          attempt.secret,
        );
        if (result.status === "pending") return;
        if (result.status === "link_required" && result.link) {
          setLink({ provider: attempt.provider, ...result.link });
          return;
        }
        if (result.status === "email_required") {
          setSignUp({
            provider: attempt.provider,
            emailHint: result.emailHint,
          });
          return;
        }
        if (result.status === "signed_in" && result.tokens) {
          finish(result.tokens);
          return;
        }
        setAttempt(null);
        setError(result.reason ?? "failed");
      } catch (err) {
        if (err instanceof ApiError && err.status > 0) {
          setAttempt(null);
          setError(errorOf(err));
        }
      } finally {
        checking.current = false;
      }
    };
    const timer = window.setInterval(() => void check(), POLL_MS);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [attempt, link, signUp, finish]);

  const start = useCallback(async (provider: ConnectionProvider) => {
    setStarting(provider);
    setError(null);
    setLink(null);
    setSignUp(null);
    try {
      const secret = randomSecret();
      const started = await api.startProviderSignIn(
        provider,
        await sha256Hex(secret),
      );
      window.open(started.authorizeUrl, "_blank", "noopener,noreferrer");
      setAttempt({
        provider,
        attemptId: started.attemptId,
        secret,
        startedAt: Date.now(),
      });
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setStarting(null);
    }
  }, []);

  const connect = useCallback(
    async (proof: { password: string } | { takeOver: true }) => {
      if (!attempt) return;
      const tokens = await api.connectProviderSignIn(attempt.attemptId, {
        secret: attempt.secret,
        ...proof,
      });
      finish(tokens);
    },
    [attempt, finish],
  );

  const finishSignUp = useCallback(
    async (email: string) => {
      if (!attempt) return;
      try {
        finish(
          await api.finishProviderSignUp(attempt.attemptId, {
            secret: attempt.secret,
            email,
          }),
        );
      } catch (err) {
        if (!(err instanceof ApiError && err.code === "EMAIL_ALREADY_USED")) {
          throw err;
        }
        const next = await api.claimProviderSignIn(
          attempt.attemptId,
          attempt.secret,
        );
        if (next.status !== "link_required" || !next.link) throw err;
        setSignUp(null);
        setLink({ provider: attempt.provider, ...next.link });
      }
    },
    [attempt, finish],
  );

  const cancel = useCallback(() => {
    setAttempt(null);
    setLink(null);
    setSignUp(null);
    setError(null);
  }, []);

  return {
    waitingFor: link || signUp ? null : (attempt?.provider ?? null),
    link,
    signUp,
    finishSignUp,
    starting,
    error,
    start,
    connect,
    cancel,
  };
}
