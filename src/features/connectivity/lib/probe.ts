import { DIAG_ENDPOINTS } from "./diagnostics";
import type { ConnectionProbe } from "./classify";

const API_PROBE_TIMEOUT_MS = 6000;

async function probeApiRenderer(): Promise<ConnectionProbe["api"]> {
  try {
    const res = await fetch(`${DIAG_ENDPOINTS.api}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(API_PROBE_TIMEOUT_MS),
    });
    return {
      ok: res.ok,
      status: res.status,
      failure: res.ok ? null : "failed",
    };
  } catch (err) {
    const isTimeout =
      (err as { name?: string } | null)?.name === "TimeoutError";
    return { ok: false, failure: isTimeout ? "timeout" : "failed" };
  }
}

export async function probeConnection(): Promise<ConnectionProbe> {
  const deviceOnline =
    typeof navigator === "undefined" ? true : navigator.onLine;
  const api = await probeApiRenderer();
  return {
    deviceOnline,
    api,
    internet: null,
    cloudflare: null,
    youtube: null,
    youtubeFailure: null,
    country: null,
    remoteStatus: null,
  };
}
