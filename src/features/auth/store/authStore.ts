import { create } from "zustand";
import { api, ApiError, HumanCheckCancelledError } from "@/shared/api";
import {
  clearAuthSession,
  getAuthSession,
  setAuthSession,
  refreshAuthSession,
  runSignOutTasks,
  type AuthTokens,
  type AuthUser,
} from "@/shared/api";
import { playerEngine } from "@/features/player";
import { queryCache } from "@/shared/cache/queryCache";
import {
  clearPersistedScreenCache,
  clearScreenCache,
} from "@/shared/cache/screenCache";
import { useSearchHistoryStore } from "@/features/search/store/searchHistoryStore";
import { prefersSignOutWithLiner, signOutYoutube } from "@/shared/youtube";
import {
  IS_BETA_MODE,
  shouldResetSessionForBeta,
} from "@/shared/config/channel";

const SESSION_CHANNEL_KEY = "liner_auth_session_channel";

function readSessionChannel(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(SESSION_CHANNEL_KEY);
  } catch {
    return null;
  }
}

function markSessionChannel(): void {
  if (typeof window === "undefined") return;
  try {
    if (IS_BETA_MODE) localStorage.setItem(SESSION_CHANNEL_KEY, "beta");
    else localStorage.removeItem(SESSION_CHANNEL_KEY);
  } catch {}
}

function clearSessionChannel(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SESSION_CHANNEL_KEY);
  } catch {}
}

export type AuthStatus = "initializing" | "authenticated" | "anonymous";
export type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    username: string,
    displayName: string,
  ) => Promise<void>;
  /** merges fields the api just answered into the signed-in user (and the stored session) */
  patchUser: (patch: Partial<AuthUser>) => void;
  /** reads `GET /v1/me` again, e.g. after the avatar changed */
  refreshUser: () => Promise<AuthUser>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser) => void;
  acceptTokens: (tokens: AuthTokens) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: "initializing",
  user: null,
  initialize: async () => {
    const stored = getAuthSession();
    if (!stored) {
      set({ status: "anonymous", user: null });
      return;
    }
    if (shouldResetSessionForBeta(readSessionChannel())) {
      setAuthSession(null);
      clearSessionChannel();
      queryCache.clear();
      clearScreenCache();
      clearPersistedScreenCache();
      set({ status: "anonymous", user: null });
      return;
    }
    // Optimistically authenticate if stored user is present
    if (stored.user) {
      set({ status: "authenticated", user: stored.user });
    }
    try {
      const getMePromise = api.getMe();
      const timeoutPromise = new Promise<null>((_, reject) =>
        setTimeout(() => reject(new Error("Auth initialize timeout")), 6000),
      );
      const user = await Promise.race([getMePromise, timeoutPromise]);
      const current = getAuthSession();
      if (current) setAuthSession({ ...current, user: user ?? current.user });
      set({
        status: "authenticated",
        user: user ?? current?.user ?? stored.user,
      });
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.code === "BETA_REQUIRED" || err.code === "BETA_DISCORD_ONLY")
      ) {
        setAuthSession(null);
        clearSessionChannel();
        set({ status: "anonymous", user: null });
        return;
      }
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        // Attempt refresh before clearing session in case access token expired between sessions
        const current = getAuthSession();
        if (current?.refreshToken) {
          try {
            const refreshed = await refreshAuthSession();
            if (refreshed) {
              const retryUser = await api.getMe().catch(() => null);
              const active = getAuthSession();
              if (active)
                setAuthSession({ ...active, user: retryUser ?? active.user });
              set({
                status: "authenticated",
                user:
                  retryUser ?? refreshed.user ?? current.user ?? stored.user,
              });
              return;
            }
          } catch {
            // refresh failed
          }
        }
        // refreshAuthSession already drops the session when the server rejects the refresh token (401/403).
        // still here = the refresh failed for a transient reason (network, 5xx), so keep the user signed in.
        // shortcut: a server answering 400/422 for a dead refresh token keeps a broken session, use logout then
        const remaining = getAuthSession();
        if (remaining?.refreshToken) {
          set({ status: "authenticated", user: remaining.user ?? stored.user });
          return;
        }
        setAuthSession(null);
        set({ status: "anonymous", user: null });
      } else {
        // If it's a network error, timeout, or transient 5xx, preserve authenticated state if we have a stored session
        if (stored.user || stored.accessToken) {
          set({ status: "authenticated", user: stored.user });
        } else {
          setAuthSession(null);
          set({ status: "anonymous", user: null });
        }
      }
    }
  },
  login: async (email, password) => {
    const result = await api.login(email, password);
    markSessionChannel();
    queryCache.clear();
    clearScreenCache();
    clearPersistedScreenCache();
    set({ status: "authenticated", user: result.user });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("library:changed"));
    }
  },
  register: async (email, password, username, displayName) => {
    const result = await api.register(email, password, username, displayName);
    markSessionChannel();
    queryCache.clear();
    clearScreenCache();
    clearPersistedScreenCache();
    set({ status: "authenticated", user: result.user });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("library:changed"));
    }
  },
  patchUser: (patch) => {
    const current = getAuthSession();
    if (current) {
      setAuthSession({ ...current, user: { ...current.user, ...patch } });
    }
    set((prev) => ({
      user: prev.user ? { ...prev.user, ...patch } : prev.user,
    }));
  },
  refreshUser: async () => {
    const user = await api.getMe();
    const current = getAuthSession();
    if (current) setAuthSession({ ...current, user });
    set({ user });
    return user;
  },
  acceptTokens: (tokens) => {
    setAuthSession(tokens);
    markSessionChannel();
    queryCache.clear();
    clearScreenCache();
    clearPersistedScreenCache();
    set({ status: "authenticated", user: tokens.user });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("library:changed"));
    }
  },
  setUser: (user) => {
    const current = getAuthSession();
    if (current) setAuthSession({ ...current, user });
    set({ user });
  },
  logout: async () => {
    await clearPlayback();
    try {
      window.linerElectron?.closeOverlay?.();
      window.linerElectron?.sendOverlayAction?.({ type: "closeOverlay" });
    } catch {}
    if (
      typeof window !== "undefined" &&
      window.location.hash.includes("/player")
    ) {
      window.location.hash = "#/";
    }
    clearSessionChannel();
    await clearAuthSession();
    if (prefersSignOutWithLiner()) void signOutYoutube().catch(() => {});
    queryCache.clear();
    clearScreenCache();
    clearPersistedScreenCache();
    useSearchHistoryStore.getState().clearHistory();
    await runSignOutTasks(SIGN_OUT_TASKS_TIMEOUT_MS);
    set({ status: "anonymous", user: null });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("library:changed"));
    }
  },
}));

const PLAYBACK_CLEAR_TIMEOUT_MS = 3_000;
const SIGN_OUT_TASKS_TIMEOUT_MS = 10_000;

async function clearPlayback(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, PLAYBACK_CLEAR_TIMEOUT_MS);
  });
  try {
    await Promise.race([playerEngine.stopAndClear().catch(() => {}), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

useAuthStore.subscribe((state, previous) => {
  if (state.status === "anonymous" && previous.status !== "anonymous") {
    void clearPlayback();
  }
});

export function getAuthErrorCode(error: unknown): string {
  if (error instanceof HumanCheckCancelledError) return "human_check_cancelled";
  if (!(error instanceof ApiError)) return "server_unavailable";
  if (error.status === 0) return "server_unavailable";
  // 5xx and cloudflare 52x: the server is down, not the user's input or connection
  if (error.status >= 500) return "server_error";
  if (error.code === "INVALID_CREDENTIALS") return "invalid_credentials";
  if (error.code === "EMAIL_ALREADY_USED") return "email_already_used";
  if (error.code === "USERNAME_TAKEN") return "username_taken";
  if (error.code === "INVALID_USERNAME") return "invalid_username";
  if (error.code === "INVALID_INPUT") return "invalid_input";
  if (error.code === "BETA_DISCORD_ONLY") return "beta_discord_only";
  if (error.code === "BETA_REQUIRED") return "beta_required";
  if (error.code === "BETA_REGISTRATION_CLOSED")
    return "beta_registration_closed";
  if (error.code?.startsWith("TURNSTILE_")) return "human_check_failed";
  return "unknown_error";
}

export function authErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Unable to reach the server.";
  if (error.code === "INVALID_CREDENTIALS")
    return "Email or password is incorrect.";
  if (error.code === "EMAIL_ALREADY_USED")
    return "This email is already in use.";
  if (error.code === "USERNAME_TAKEN")
    return "This username is already taken. Please choose another.";
  if (error.code === "INVALID_USERNAME")
    return "Username must be 3-30 lowercase characters (a-z, 0-9, _).";
  if (error.code === "BETA_DISCORD_ONLY")
    return "This beta release is only available via Discord. Link Discord at tryliner.fun/account first.";
  if (error.code === "BETA_REQUIRED")
    return "Beta role in the Liner Discord server is required to sign in.";
  if (error.code === "BETA_REGISTRATION_CLOSED")
    return "Registration is not available during the beta.";
  // unknown api errors stay generic, never surface raw bodies
  return "Something went wrong. Please try again.";
}
