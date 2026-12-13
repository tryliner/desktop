import { SHARE_BASE_URL } from "@/shared/utils/share";

// endpoint bases duplicated here on purpose: importing @/shared/api would
// close an import cycle (api hooks record failures into this feature).
const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ||
  "https://api.tryliner.fun";
const COVERS_BASE =
  (import.meta.env.VITE_COVERS_PROXY_URL as string | undefined)?.replace(
    /\/+$/,
    "",
  ) || "https://covers.tryliner.fun";

const CHECK_TIMEOUT_MS = 8000;

// real origins probed, reused for the dump file metadata
export const DIAG_ENDPOINTS = {
  api: API_BASE,
  covers: COVERS_BASE,
  link: SHARE_BASE_URL,
};

export type CheckStatus = "ok" | "fail" | "skip";

export interface DiagCheck {
  id:
    | "device"
    | "api"
    | "covers"
    | "link"
    | "dns"
    | "tcp"
    | "tls"
    | "control"
    | "trace"
    | "platform"
    | "main";
  host?: string;
  status: CheckStatus;
  detail?: string;
  latencyMs?: number;
}

export interface DiagnosticsResult {
  checks: DiagCheck[];
}

function shortError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.replace(/^TypeError:\s*/i, "").slice(0, 120) || "failed";
}

async function timedFetch(url: string, init?: RequestInit): Promise<DiagCheck> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  const start = performance.now();
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const ms = Math.round(performance.now() - start);
    if (!res.ok)
      return {
        id: "api",
        status: "fail",
        detail: `HTTP ${res.status}`,
        latencyMs: ms,
      };
    return {
      id: "api",
      status: "ok",
      detail: `HTTP ${res.status}`,
      latencyMs: ms,
    };
  } catch (err) {
    return { id: "api", status: "fail", detail: shortError(err) };
  } finally {
    clearTimeout(timer);
  }
}

// runs every connectivity probe: browser state, http reachability per backend,
// never throws, every probe degrades to fail/skip with a reason.
export async function runAllChecks(): Promise<DiagnosticsResult> {
  const checks: DiagCheck[] = [];

  checks.push(
    typeof navigator !== "undefined" && navigator.onLine
      ? { id: "device", status: "ok", detail: "online" }
      : { id: "device", status: "fail", detail: "os reports offline" },
  );

  checks.push(await timedFetch(`${API_BASE}/health`));

  const ping = async (id: DiagCheck["id"], url: string): Promise<DiagCheck> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
    const start = performance.now();
    try {
      // opaque ping, no cors needed, resolving at all means reachable
      await fetch(url, { mode: "no-cors", signal: controller.signal });
      return {
        id,
        status: "ok",
        latencyMs: Math.round(performance.now() - start),
      };
    } catch (err) {
      return { id, status: "fail", detail: shortError(err) };
    } finally {
      clearTimeout(timer);
    }
  };
  checks.push(await ping("covers", COVERS_BASE));
  checks.push(await ping("link", `${SHARE_BASE_URL}/health`));

  return { checks };
}
