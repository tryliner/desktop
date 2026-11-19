import { asArray } from "./json";

const VISITOR_DATA_PATTERN = /Cg[s-v][A-Za-z0-9_-]{20,}(?:%3D|=){0,2}/;
const SW_JS_DATA = "https://www.youtube.com/sw.js_data";
const FETCH_TIMEOUT_MS = 8_000;
const FAILURE_COOLDOWN_MS = 60_000;
// youtube ties visitor data to the ip; it stays good for about 6 hours
const TTL_MS = 5.5 * 60 * 60 * 1000;

function fromJson(text: string): string | null {
  try {
    const body = text.startsWith(")]}'")
      ? text.slice(text.indexOf("\n") + 1)
      : text;
    const value = asArray(
      asArray(
        asArray(asArray(asArray(JSON.parse(body) as unknown)[0])[2])[0],
      )[0],
    )[13];
    return typeof value === "string" && VISITOR_DATA_PATTERN.test(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

/** The visitor data in the text of `https://www.youtube.com/sw.js_data`, null when there is none. */
export function parseVisitorData(swJsData: string): string | null {
  return (
    fromJson(swJsData) ?? swJsData.match(VISITOR_DATA_PATTERN)?.[0] ?? null
  );
}

/** What {@link createVisitorDataStore} needs. */
export interface VisitorDataStoreOptions {
  /** default: the global fetch */
  fetch?: (input: string, init: RequestInit) => Promise<Response>;
  userAgent?: string;
  /** told once per fetch outcome; default: silent */
  log?: (message: string, error?: unknown) => void;
}

/** The visitor data of this ip, fetched once and kept 5.5 h. */
export interface VisitorDataStore {
  /** the current visitor data, `""` when youtube gives none (requests work without it) */
  get(): Promise<string>;
  /** forgets it (youtube refused the session); the next `get` fetches again */
  reset(): void;
}

/**
 * Visitor data from sw.js_data: one fetch at a time, kept 5.5 hours, after a failure no new
 * fetch for a minute (the stale value, if any, is answered meanwhile).
 */
export function createVisitorDataStore(
  options: VisitorDataStoreOptions = {},
): VisitorDataStore {
  const send = options.fetch ?? ((input, init) => fetch(input, init));
  let cached: { value: string; expiresAt: number } | null = null;
  let pending: Promise<string> | null = null;
  let failedAt = 0;

  const load = async (): Promise<string> => {
    try {
      const response = await send(SW_JS_DATA, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: options.userAgent ? { "user-agent": options.userAgent } : {},
      });
      if (!response.ok)
        throw new Error(`sw.js_data returned ${response.status}`);
      const value = parseVisitorData(await response.text());
      if (!value) throw new Error("no visitor data in sw.js_data");
      failedAt = 0;
      cached = { value, expiresAt: Date.now() + TTL_MS };
      options.log?.(`visitor data ready: ${value.slice(0, 16)}…`);
      return value;
    } catch (error) {
      failedAt = Date.now();
      options.log?.("visitor data fetch failed", error);
      return cached?.value ?? "";
    } finally {
      pending = null;
    }
  };

  return {
    get() {
      const now = Date.now();
      if (cached && cached.expiresAt > now)
        return Promise.resolve(cached.value);
      if (pending) return pending;
      if (now - failedAt < FAILURE_COOLDOWN_MS)
        return Promise.resolve(cached?.value ?? "");
      pending = load();
      return pending;
    },
    reset() {
      cached = null;
      failedAt = 0;
    },
  };
}
