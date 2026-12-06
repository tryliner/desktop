import { ApiError } from "../apiError";
import { getValidAccessToken } from "../auth-session";
import { getApiBaseUrl } from "../baseUrl";
import { heldEdgeKey } from "../edgeKey";
import { CLIENT_HEADERS } from "../http/clientHeaders";
import { call } from "../call";
import { signApiRequest, syncServerTime } from "../requestSigner";
import { buildRoute } from "../route";
import { instrumentalAnswer, readLyricsEvents } from "./lyricsEvents";
import type {
  ApiBody,
  LyricsSearchResult,
  LyricsStreamEvent,
} from "@/shared/contracts";

const LYRICS_CONNECT_TIMEOUT_MS = 12000;

type LyricsReport = Omit<
  ApiBody<"PUT /v1/me/lyrics/reports/:id">,
  "title" | "artist" | "durationMs"
>;

type LyricsHint = { title: string; artist: string; durationMs?: number };

function hintQuery(hint: LyricsHint) {
  return {
    title: hint.title.trim(),
    artist: hint.artist.trim(),
    durationMs:
      hint.durationMs && hint.durationMs > 0
        ? String(Math.round(hint.durationMs))
        : undefined,
  };
}

async function connect(
  path: string,
  signal: AbortSignal | undefined,
  heldEtag: string | undefined,
): Promise<Response> {
  const signedHeaders = await signApiRequest("GET", path);
  const accessToken = await getValidAccessToken();
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), LYRICS_CONNECT_TIMEOUT_MS);
  const edgeKey = heldEdgeKey();
  try {
    return await fetch(`${getApiBaseUrl()}${path}`, {
      credentials: "include",
      signal: signal
        ? AbortSignal.any([signal, timeout.signal])
        : timeout.signal,
      headers: {
        ...CLIENT_HEADERS,
        ...(edgeKey ? { "x-liner-edge": edgeKey } : {}),
        Accept: "application/json, text/event-stream",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(heldEtag ? { "If-None-Match": heldEtag } : {}),
        ...signedHeaders,
      },
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    if (timeout.signal.aborted)
      throw new ApiError(0, "Lyrics request timed out.", "TIMEOUT_ERROR");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const lyricsApi = {
  async searchLyrics(
    hint: LyricsHint,
    signal?: AbortSignal,
  ): Promise<LyricsSearchResult | null> {
    try {
      const answer = await call(
        "GET /v1/me/lyrics/search",
        { query: hintQuery(hint) },
        { signal },
      );
      return answer as unknown as LyricsSearchResult;
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 404 &&
        err.code === "LYRICS_NOT_FOUND"
      ) {
        return null;
      }
      throw err;
    }
  },

  async reportLyrics(
    track: { id: string; title: string; artist: string; durationMs?: number },
    report: LyricsReport,
  ): Promise<void> {
    await call("PUT /v1/me/lyrics/reports/:id", {
      params: { id: track.id },
      body: {
        ...report,
        title: track.title.trim().slice(0, 300),
        artist: track.artist.trim().slice(0, 300),
        ...(track.durationMs && track.durationMs > 0
          ? { durationMs: Math.round(track.durationMs) }
          : {}),
      },
    });
  },

  async lyricsChangesSince(
    since: string,
    signal?: AbortSignal,
  ): Promise<{ ids: string[]; now: string; reset: boolean }> {
    return call("GET /v1/me/lyrics/changes", { query: { since } }, { signal });
  },

  async *streamLyrics(
    id: string,
    signal?: AbortSignal,
    _hint?: LyricsHint,
    heldEtag?: string,
  ): AsyncGenerator<LyricsStreamEvent> {
    const { path } = buildRoute("GET /v1/tracks/:id/lyrics", {
      params: { id },
      query: {},
    });
    const res = await connect(path, signal, heldEtag);
    const date = res.headers?.get?.("date");
    if (date) syncServerTime(date);

    if (res.status === 304) {
      yield { type: "unchanged" };
      return;
    }
    if (!res.ok || !res.body) {
      const requestId = res.headers?.get?.("x-request-id") ?? undefined;
      throw new ApiError(res.status, res.statusText, undefined, requestId);
    }
    const etag = res.headers.get("etag");
    if (etag) yield { type: "validator", etag };
    if (res.headers.get("content-type")?.includes("application/json")) {
      yield instrumentalAnswer(await res.json());
      return;
    }
    yield* readLyricsEvents(res.body);
  },
};
