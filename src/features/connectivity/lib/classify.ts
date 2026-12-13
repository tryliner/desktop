import type {
  NetFailureKind,
  RemoteStatusFeed,
} from "@/features/connectivity/probeContracts";

export type ConnectionIssue =
  | "isp_blocked_all"
  | "youtube_blocked"
  | "youtube_refused"
  | "api_degraded"
  | "api_outage"
  | "offline";

export type IssueGroup =
  "isp_blocked" | "youtube" | "api_degraded" | "api_outage" | "offline";

export interface ConnectionProbe {
  deviceOnline: boolean;
  api: {
    ok: boolean;
    status?: number;
    failure?: NetFailureKind | null;
  };
  internet: boolean | null;
  cloudflare: boolean | null;
  youtube: boolean | null;
  youtubeFailure?: NetFailureKind | null;
  country: string | null;
  remoteStatus: RemoteStatusFeed | null;
}

export interface ClassifyOptions {
  hasRecentApiFailures?: boolean;
}

function isDpiFailure(kind: NetFailureKind | null | undefined): boolean {
  return kind === "reset" || kind === "dns";
}

export function classifyConnectionIssue(
  probe: ConnectionProbe,
  options: ClassifyOptions = {},
): ConnectionIssue | null {
  // 1. Confirmed global outage via status.json (including manual override when /health still responds 200)
  if (probe.remoteStatus?.status === "outage") return "api_outage";

  // 2. Device has no internet at all
  if (!probe.deviceOnline) return "offline";
  if (!probe.api.ok && probe.internet === false) return "offline";

  // 3. API itself is unreachable or returning 5xx while user has internet
  if (!probe.api.ok) {
    // Explicit 5xx from the API means packets reached the server — it's an outage on our side
    if (probe.api.status !== undefined && probe.api.status >= 500) {
      return "api_outage";
    }

    // Network-level failure (reset / dns / timeout / failed) while neutral internet is up:
    // distinguish ISP/DPI block (e.g. TSPU in RU blocking Cloudflare & YouTube) from a real global outage
    const dpiSignal =
      isDpiFailure(probe.api.failure) ||
      probe.cloudflare === false ||
      probe.youtube === false;

    if (dpiSignal) {
      return "isp_blocked_all";
    }

    return "api_outage";
  }

  // 4. API /health is OK, check for partial degradation (manual feed or recent 5xx/timeout bursts)
  if (
    probe.remoteStatus?.status === "degraded" ||
    options.hasRecentApiFailures
  ) {
    return "api_degraded";
  }

  // 5. API is healthy, but YouTube is blocked/unreachable (reset / dns / timeout)
  if (probe.youtube === false && probe.internet === true) {
    return "youtube_blocked";
  }

  return null;
}

export function issueGroup(issue: ConnectionIssue): IssueGroup {
  switch (issue) {
    case "isp_blocked_all":
      return "isp_blocked";
    case "youtube_blocked":
    case "youtube_refused":
      return "youtube";
    case "api_degraded":
      return "api_degraded";
    case "api_outage":
      return "api_outage";
    case "offline":
      return "offline";
  }
}

export function isOurSideIssue(issue: ConnectionIssue): boolean {
  return issue === "api_degraded" || issue === "api_outage";
}

export function isBlockIssue(issue: ConnectionIssue): boolean {
  return (
    issue === "isp_blocked_all" ||
    issue === "youtube_blocked" ||
    issue === "youtube_refused"
  );
}
