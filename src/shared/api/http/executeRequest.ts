import {
  getAuthSession,
  getSessionExpiryMs,
  getValidAccessToken,
  refreshAuthSession,
  setAuthSession,
} from "../auth-session";
import { getApiBaseUrl } from "../baseUrl";
import { signApiRequest, syncServerTime } from "../requestSigner";
import { telemetry } from "@/shared/telemetry";
import { ApiError } from "../apiError";
import { refreshEdgeKey } from "../edgeKey";
import { runHumanCheck } from "../humanCheck";
import { DEFAULT_TIMEOUT_MS, fetchWithTimeout } from "./fetchWithTimeout";
import {
  errorFromResponse,
  elapsedMs,
  recordFailure,
  recordFetchFailure,
  requestIdOf,
  type RequestTrace,
} from "./failure";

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
  try {
    const res = await fetchWithTimeout(
      getApiBaseUrl() + input.path,
      {
        method: input.method,
        body,
        signal: input.signal,
        credentials: input.credentials ?? "include",
        headers: {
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

  if (
    res.status === 401 &&
    input.allowRefresh !== false &&
    !isAuthPath(input.path)
  ) {
    const next = await retryToken(token);
    if (next) res = await send(input, trace, next);
  }

  const refusal = input.edgeRetry === false ? null : edgeRefusal(res);
  if (refusal && (await recoverFromEdge(refusal))) {
    return executeRequest({ ...input, edgeRetry: false });
  }

  const requestId = requestIdOf(res);
  telemetry.trackNetwork(
    trace.method,
    trace.path,
    res.status,
    elapsedMs(trace),
    requestId,
  );
  input.onResponse?.(res);
  if (res.status === 304) return undefined;
  if (!res.ok) {
    const error = await errorFromResponse(trace, res);
    if (
      !isAuthPath(input.path) &&
      (error.code === "BETA_REQUIRED" || error.code === "BETA_DISCORD_ONLY") &&
      getAuthSession()
    ) {
      setAuthSession(null);
    }
    throw error;
  }
  if (res.status === 204) return undefined;
  return res.json();
}
