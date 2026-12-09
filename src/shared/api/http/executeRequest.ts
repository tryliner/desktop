import {
  getAuthSession,
  getSessionExpiryMs,
  getValidAccessToken,
  refreshAuthSession,
  setAuthSession,
} from "../auth-session";
import { getApiBaseUrl } from "../baseUrl";
import { CLIENT_HEADERS } from "./clientHeaders";
import { signApiRequest, syncServerTime } from "../requestSigner";
import { ApiError } from "../apiError";
import { heldEdgeKey, refreshEdgeKey } from "../edgeKey";
import { runHumanCheck } from "../humanCheck";
import { DEFAULT_TIMEOUT_MS, fetchWithTimeout } from "./fetchWithTimeout";
import {
  errorFromResponse,
  recordFailure,
  recordFetchFailure,
  type RequestTrace,
} from "./failure";
import { logger } from "@/shared/utils/logger";

export interface RequestInput {
  method: string;
  path: string;
  body?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  allowRefresh?: boolean;
  timeoutMs?: number;
  /** "include" sends the cloudflare edge cookie on auth calls */
  credentials?: RequestCredentials;
  onResponse?: (res: Response) => void;
  edgeRetry?: boolean;
}

type EdgeRefusal = "challenge" | "blocked";

const DEAD_SESSION_CODES = new Set([
  "INVALID_TOKEN",
  "UNAUTHORIZED",
  "USER_NOT_FOUND",
  "INVALID_REFRESH_TOKEN",
  "REFRESH_SESSION_EXPIRED",
]);

async function rejectionCode(res: Response): Promise<string> {
  try {
    const data = (await res.clone().json()) as { code?: unknown } | null;
    return typeof data?.code === "string" ? data.code : "";
  } catch {
    return "";
  }
}

async function dropRejectedSession(
  res: Response,
  sentToken: string | null,
): Promise<void> {
  if (!DEAD_SESSION_CODES.has(await rejectionCode(res))) return;
  const current = getAuthSession();
  if (!current) return;
  if (sentToken && current.accessToken !== sentToken) return;
  logger.warn("Auth", "signed out: the api rejected the session");
  setAuthSession(null);
}

function edgeRefusal(res: Response): EdgeRefusal | null {
  if (res.status !== 403) return null;
  if (res.headers?.get?.("cf-mitigated") === "challenge") return "challenge";
  return res.headers?.get?.("x-instance") ? null : "blocked";
}

let edgeRecovery: Promise<boolean> | null = null;

function recoverFromEdge(refusal: EdgeRefusal): Promise<boolean> {
  if (!edgeRecovery) {
    const attempt =
      refusal === "challenge"
        ? runHumanCheck("login", "required").then(() => true)
        : refreshEdgeKey();
    edgeRecovery = attempt
      .catch(() => false)
      .finally(() => {
        edgeRecovery = null;
      });
  }
  return edgeRecovery;
}

function isAuthPath(path: string): boolean {
  return path.startsWith("/v1/auth/");
}

function isAbort(input: RequestInput, err: unknown): boolean {
  return (
    Boolean(input.signal?.aborted) ||
    (err instanceof Error && err.name === "AbortError")
  );
}

async function startToken(
  input: RequestInput,
  trace: RequestTrace,
): Promise<string | null> {
  if (input.allowRefresh === false) return null;
  const session = getAuthSession();
  const token = await getValidAccessToken();
  if (token || !session?.accessToken || isAuthPath(input.path)) return token;
  const expiryMs = getSessionExpiryMs(session);
  if (expiryMs && expiryMs > Date.now()) return session.accessToken;
  recordFailure(trace, 0);
  throw new ApiError(0, "Network error during token refresh.", "NETWORK_ERROR");
}

async function retryToken(usedToken: string | null): Promise<string | null> {
  const session = getAuthSession();
  if (session?.accessToken && session.accessToken !== usedToken) {
    return session.accessToken;
  }
  if (!session?.refreshToken) return null;
  const refreshed = await refreshAuthSession();
  const next = refreshed?.accessToken ?? null;
  if (!next && getAuthSession()?.refreshToken) {
    throw new ApiError(
      0,
      "Failed to refresh auth session due to network issue",
      "NETWORK_ERROR",
    );
  }
  return next;
}

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH"]);

export function requestBody(
  method: string,
  body: string | null | undefined,
): string | undefined {
  if (body != null) return body;
  return WRITE_METHODS.has(method.toUpperCase()) ? "{}" : undefined;
}

async function send(
  input: RequestInput,
  trace: RequestTrace,
  token: string | null,
): Promise<Response> {
  const body = requestBody(input.method, input.body);
  const signed = await signApiRequest(input.method, input.path, body ?? null);
  const { Authorization: _ignored, ...extra } = input.headers ?? {};
  const edgeKey = heldEdgeKey();
  try {
    const res = await fetchWithTimeout(
      getApiBaseUrl() + input.path,
      {
        method: input.method,
        body,
        signal: input.signal,
        credentials: input.credentials ?? "include",
        headers: {
          ...CLIENT_HEADERS,
          ...(edgeKey ? { "x-liner-edge": edgeKey } : {}),
          ...(body != null ? { "Content-Type": "application/json" } : {}),
          ...extra,
          ...signed,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      input.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
    const date = res.headers?.get?.("date");
    if (date) syncServerTime(date);
    return res;
  } catch (err) {
    if (isAbort(input, err)) throw err;
    recordFetchFailure(trace, err);
    throw err;
  }
}

export async function executeRequest(input: RequestInput): Promise<unknown> {
  const trace: RequestTrace = {
    method: input.method,
    path: input.path,
    startTime: performance.now(),
  };
  const token = await startToken(input, trace);
  let res = await send(input, trace, token);
  let sentToken = token;
  const sessionBound = input.allowRefresh !== false && !isAuthPath(input.path);

  if (res.status === 401 && sessionBound) {
    const next = await retryToken(token);
    if (next) {
      res = await send(input, trace, next);
      sentToken = next;
    }
  }

  if (res.status === 401 && sessionBound) {
    await dropRejectedSession(res, sentToken);
  }

  const refusal = input.edgeRetry === false ? null : edgeRefusal(res);
  if (refusal && (await recoverFromEdge(refusal))) {
    return executeRequest({ ...input, edgeRetry: false });
  }

  input.onResponse?.(res);
  if (res.status === 304) return undefined;
  if (!res.ok) {
    throw await errorFromResponse(trace, res);
  }
  if (res.status === 204) return undefined;
  return res.json();
}
