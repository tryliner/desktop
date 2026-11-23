import type { NetFailureKind } from "./types";

export type ProbeOutcome =
  | { status: number; body: string }
  | { error: NetFailureKind };

const TIMEOUT_RE =
  /timeout|timed[_\s-]?out|ERR_TIMED_OUT|ERR_CONNECTION_TIMED_OUT|ETIMEDOUT/i;
const DNS_RE = /ERR_NAME_NOT_RESOLVED|ENOTFOUND|EAI_NONAME|EAI_AGAIN/i;
const RESET_RE =
  /ERR_CONNECTION_RESET|ERR_CONNECTION_CLOSED|ERR_CONNECTION_ABORTED|ERR_SSL_PROTOCOL_ERROR|ERR_TLS_HANDSHAKE_FAILED|ECONNRESET/i;

function errorText(error: unknown): string {
  if (!error || typeof error !== "object") return String(error ?? "");
  const parts: string[] = [];
  const e = error as {
    name?: unknown;
    code?: unknown;
    message?: unknown;
    cause?: unknown;
  };
  if (typeof e.name === "string") parts.push(e.name);
  if (typeof e.code === "string") parts.push(e.code);
  if (typeof e.message === "string") parts.push(e.message);
  if (e.cause && typeof e.cause === "object") {
    const c = e.cause as { code?: unknown; message?: unknown };
    if (typeof c.code === "string") parts.push(c.code);
    if (typeof c.message === "string") parts.push(c.message);
  }
  return parts.join(" ");
}

export function classifyNetError(error: unknown): NetFailureKind {
  const text = errorText(error);
  if (TIMEOUT_RE.test(text)) return "timeout";
  if (DNS_RE.test(text)) return "dns";
  if (RESET_RE.test(text)) return "reset";
  return "failed";
}

export function failureOf(
  outcome: ProbeOutcome,
  expectedStatus?: number,
): NetFailureKind | null {
  if ("error" in outcome) return outcome.error;
  if (expectedStatus !== undefined) {
    return outcome.status === expectedStatus ? null : "failed";
  }
  return outcome.status >= 200 && outcome.status < 300 ? null : "failed";
}
