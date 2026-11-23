import { net } from "electron";
import { handleTrusted } from "../ipc-guard.js";
import type {
  ApiProbeResult,
  NetProbeOptions,
  NetProbeResult,
  RemoteStatusFeed,
  ServiceStatus,
} from "./types";
import {
  classifyNetError,
  failureOf,
  type ProbeOutcome,
} from "./outcome.js";
import { activeNetSimulation } from "../netsim/install.js";

const PROBE_TIMEOUT_MS = 5000;
const STATUS_TIMEOUT_MS = 4500;
const STATUS_CACHE_TTL_MS = 60_000;
const COUNTRY_RE = /^loc=([A-Z]{2})$/m;

const DEFAULT_STATUS_URLS = [
  "https://raw.githubusercontent.com/tryliner/status/main/status.json",
  "https://cdn.jsdelivr.net/gh/tryliner/status@main/status.json",
];

let cachedStatus: { feed: RemoteStatusFeed; at: number } | null = null;

async function probe(
  url: string,
  readBody = false,
  timeoutMs = PROBE_TIMEOUT_MS,
): Promise<ProbeOutcome> {
  try {
    const res = await net.fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "manual",
      cache: "no-store",
    });
    const body = readBody ? (await res.text()).slice(0, 4096) : "";
    return { status: res.status, body };
  } catch (error) {
    return { error: classifyNetError(error) };
  }
}

function okStatus(outcome: ProbeOutcome, status: number): boolean {
  return "status" in outcome && outcome.status === status;
}

function isServiceStatus(value: unknown): value is ServiceStatus {
  return value === "operational" || value === "degraded" || value === "outage";
}

function parseRemoteStatus(raw: string): RemoteStatusFeed | null {
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!isServiceStatus(data.status)) return null;
    const message: Record<string, string> = {};
    if (data.message && typeof data.message === "object") {
      for (const [k, v] of Object.entries(
        data.message as Record<string, unknown>,
      )) {
        if (typeof v === "string" && v.trim()) message[k] = v.trim();
      }
    }
    return {
      status: data.status,
      ...(Object.keys(message).length > 0 ? { message } : {}),
      ...(typeof data.updatedAt === "string"
        ? { updatedAt: data.updatedAt }
        : {}),
    };
  } catch {
    return null;
  }
}

async function fetchRemoteStatus(
  urls: string[],
  bypassCache = false,
): Promise<RemoteStatusFeed | null> {
  if (
    !bypassCache &&
    cachedStatus &&
    Date.now() - cachedStatus.at < STATUS_CACHE_TTL_MS
  ) {
    return cachedStatus.feed;
  }
  const candidates = urls.length > 0 ? urls : DEFAULT_STATUS_URLS;
  for (const url of candidates) {
    const outcome = await probe(url, true, STATUS_TIMEOUT_MS);
    if ("status" in outcome && outcome.status >= 200 && outcome.status < 300) {
      const feed = parseRemoteStatus(outcome.body);
      if (feed) {
        cachedStatus = { feed, at: Date.now() };
        return feed;
      }
    }
  }
  return null;
}

async function probeApiHealth(apiUrl: string): Promise<ApiProbeResult> {
  const clean = apiUrl.replace(/\/+$/, "");
  const outcome = await probe(`${clean}/health`, false, PROBE_TIMEOUT_MS);
  if ("error" in outcome) {
    return { ok: false, failure: outcome.error };
  }
  return {
    ok: outcome.status >= 200 && outcome.status < 300,
    status: outcome.status,
    failure: outcome.status >= 200 && outcome.status < 300 ? null : "failed",
  };
}

export async function probeNetwork(
  options?: NetProbeOptions,
): Promise<NetProbeResult> {
  const apiUrl = options?.apiUrl?.trim() || "";
  const [apple, yandex, google, cloudflare, youtube, api] = await Promise.all([
    probe("https://captive.apple.com/hotspot-detect.html"),
    probe("https://ya.ru/generate_204"),
    probe("https://www.google.com/generate_204"),
    probe("https://cloudflare.com/cdn-cgi/trace", true),
    probe("https://www.youtube.com/generate_204"),
    apiUrl ? probeApiHealth(apiUrl) : Promise.resolve(null),
  ]);

  const cloudflareOk = okStatus(cloudflare, 200);
  const internet =
    okStatus(apple, 200) ||
    okStatus(yandex, 204) ||
    okStatus(google, 204) ||
    cloudflareOk;

  const shouldCheckStatus =
    Boolean(options?.includeStatus) || (api !== null && !api.ok);
  const remoteStatus = shouldCheckStatus
    ? await fetchRemoteStatus(
        options?.statusUrls ?? DEFAULT_STATUS_URLS,
        Boolean(options?.includeStatus),
      )
    : null;

  const traceBody = "body" in cloudflare ? cloudflare.body : "";
  return {
    internet,
    cloudflare: cloudflareOk,
    api,
    youtube: okStatus(youtube, 204),
    youtubeFailure: failureOf(youtube, 204),
    country:
      activeNetSimulation()?.country ??
      (cloudflareOk ? (COUNTRY_RE.exec(traceBody)?.[1] ?? null) : null),
    remoteStatus,
  };
}

export function setupNetProbe(): void {
  handleTrusted("net:probe", (_event, options?: NetProbeOptions) =>
    probeNetwork(options),
  );
}
