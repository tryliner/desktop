import type { AuthTokens, AuthUser } from "../contracts";

export type { AuthTokens, AuthUser };

import { getApiBaseUrl } from "./baseUrl";
import { buildRoute } from "./route";

const STORAGE_KEY = "liner_auth_session";
const DEAD_REFRESH_CODES = new Set([
  "INVALID_REFRESH_TOKEN",
  "REFRESH_SESSION_EXPIRED",
  "BETA_REQUIRED",
  "BETA_DISCORD_ONLY",
]);
const REFRESH_ATTEMPTS = 2;

let session: AuthTokens | null = null;
let refreshPromise: Promise<AuthTokens | null> | null = null;

function readLocal(): AuthTokens | null {
  if (typeof window === "undefined") return null;
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value ? (JSON.parse(value) as AuthTokens) : null;
  } catch {
    return null;
  }
}

function dropLocal(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

function emit() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:changed"));
  }
}

export function getAuthSession(): AuthTokens | null {
  if (session) return session;
  session = readLocal();
  return session;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    session = readLocal();
    emit();
  });
}

export function setAuthSession(next: AuthTokens | null): void {
  session = next;
  if (typeof window !== "undefined") {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else dropLocal();
  }
  emit();
}

/**
 * Returns the timestamp in milliseconds when the access token expires,
 * or null if unknown.
 */
export function getSessionExpiryMs(s: AuthTokens | null): number | null {
  // the server sends the access token's real exp as an iso string
  const t = s ? new Date(s.accessTokenExpiresAt).getTime() : NaN;
  return Number.isFinite(t) && t > 0 ? t : null;
}

/**
 * Returns a valid access token. If a refresh is already in progress, awaits it.
 * If the current access token is about to expire (< 120s) or already expired,
 * proactively triggers a single atomic session refresh and returns the fresh access token.
 */
export async function getValidAccessToken(): Promise<string | null> {
  // If a refresh is ALREADY in flight, await it to prevent concurrent requests from using stale tokens
  if (refreshPromise) {
    const refreshed = await refreshPromise;
    return refreshed?.accessToken ?? getAuthSession()?.accessToken ?? null;
  }

  const current = getAuthSession();
  if (!current?.accessToken) return null;

  const expiresAtMs = getSessionExpiryMs(current);
  // If token expiry is known and expires in less than 2 minutes (120s), proactively refresh
  if (expiresAtMs !== null && expiresAtMs - Date.now() < 120_000) {
    const refreshed = await refreshAuthSession();
    if (refreshed?.accessToken) return refreshed.accessToken;
    // If refresh failed (e.g. transient network glitch), but token is still within validity window,
    // fallback to current token rather than failing immediately
    if (expiresAtMs > Date.now()) return current.accessToken;
    return null;
  }

  return current.accessToken;
}

export function refreshAuthSession(): Promise<AuthTokens | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  const current = getAuthSession();
  if (!current?.refreshToken) {
    return Promise.resolve(null);
  }

  refreshPromise = (async () => {
    try {
      return await refreshHere(current);
    } catch (err) {
      console.error("[Auth] refreshAuthSession request failed:", err);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function refreshHere(current: AuthTokens): Promise<AuthTokens | null> {
  let reason = "";
  for (let attempt = 0; attempt < REFRESH_ATTEMPTS; attempt++) {
    const response = await postRefresh(current.refreshToken);

    if (response.ok) {
      const next = (await response.json()) as AuthTokens;
      const merged: AuthTokens = {
        ...current,
        ...next,
        user: next.user || current.user,
      };
      setAuthSession(merged);
      return merged;
    }

    if (response.status !== 401 && response.status !== 403) {
      console.warn(
        `[Auth] refresh failed with ${response.status}, keeping the session`,
      );
      return null;
    }

    const rotated = rotatedElsewhere(current.refreshToken);
    if (rotated) return rotated;

    const code = await rejectionCode(response);
    reason = [String(response.status), code].filter(Boolean).join(" ");
    if (DEAD_REFRESH_CODES.has(code)) {
      console.warn(`[Auth] signed out: refresh token rejected (${reason})`);
      if (getAuthSession()?.refreshToken === current.refreshToken) {
        setAuthSession(null);
      }
      return null;
    }
  }
  console.warn(`[Auth] refresh rejected (${reason}), keeping the session`);
  return null;
}

async function postRefresh(refreshToken: string): Promise<Response> {
  const route = buildRoute("POST /v1/auth/refresh", {
    body: { refreshToken },
  });
  const response = await fetch(`${getApiBaseUrl()}${route.path}`, {
    credentials: "include",
    method: route.method,
    headers: {
      "Content-Type": "application/json",
    },
    body: route.body,
  });
  return response;
}

function rotatedElsewhere(usedRefreshToken: string): AuthTokens | null {
  const stored = readLocal();
  if (stored?.refreshToken && stored.refreshToken !== usedRefreshToken) {
    session = stored;
    emit();
    return stored;
  }
  return null;
}

async function rejectionCode(response: Response): Promise<string> {
  try {
    const data = (await response.clone?.().json?.()) as
      Record<string, unknown> | undefined;
    return typeof data?.code === "string" ? data.code : "";
  } catch {
    return "";
  }
}

export async function clearAuthSession(): Promise<void> {
  let current = getAuthSession();
  const expiryMs = getSessionExpiryMs(current);
  if (current && expiryMs !== null && expiryMs <= Date.now()) {
    current = (await refreshAuthSession()) ?? current;
  }
  setAuthSession(null);
  if (!current?.refreshToken) return;
  const route = buildRoute("POST /v1/auth/logout", {
    body: { refreshToken: current.refreshToken },
  });
  await fetch(`${getApiBaseUrl()}${route.path}`, {
    credentials: "include",
    method: route.method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${current.accessToken}`,
    },
    body: route.body,
  }).catch(() => undefined);
}
