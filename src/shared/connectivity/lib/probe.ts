import { DIAG_ENDPOINTS } from "./diagnostics";
import type { ConnectionProbe } from "./classify";

const API_PROBE_TIMEOUT_MS = 6000;

const DEFAULT_STATUS_URLS = [
  "https://raw.githubusercontent.com/tryliner/status/main/status.json",
  "https://cdn.jsdelivr.net/gh/tryliner/status@main/status.json",
];

function configuredStatusUrls(): string[] {
  const custom = (
    import.meta.env.VITE_STATUS_URL as string | undefined
  )?.trim();
  return custom ? [custom, ...DEFAULT_STATUS_URLS] : DEFAULT_STATUS_URLS;
}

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

export interface ProbeConnectionOptions {
  includeStatus?: boolean;
}

export async function probeConnection(
  options: ProbeConnectionOptions = {},
): Promise<ConnectionProbe> {
  const deviceOnline =
    typeof navigator === "undefined" ? true : navigator.onLine;
  const bridge =
    typeof window !== "undefined" ? window.linerElectron?.probeNetwork : null;

  if (bridge) {
    const net = await bridge({
      apiUrl: DIAG_ENDPOINTS.api,
      includeStatus: options.includeStatus,
      statusUrls: configuredStatusUrls(),
    }).catch(() => null);

    const api = net?.api ?? (await probeApiRenderer());
    return {
      deviceOnline,
      api,
      internet: net ? net.internet : null,
      cloudflare: net ? net.cloudflare : null,
      youtube: net ? net.youtube : null,
      youtubeFailure: net?.youtubeFailure ?? null,
      country: net?.country ?? null,
      remoteStatus: net?.remoteStatus ?? null,
    };
  }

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
