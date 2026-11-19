import { asRecord, findFirst, trimmedString } from "../json";
import type { InnertubeRequest } from "../client";
import { rethrowIfAborted } from "../abort";

function commandToken(endpoint: unknown): string | undefined {
  return trimmedString(
    asRecord(asRecord(endpoint)?.continuationCommand)?.token,
  );
}

/** The continuation token of a browse answer, wherever youtube put it this time. */
export function extractInnertubeContinuationToken(
  body: unknown,
): string | undefined {
  return (
    commandToken(
      findFirst(body, "continuationItemRenderer")?.continuationEndpoint,
    ) ??
    trimmedString(findFirst(body, "continuationCommand")?.token) ??
    commandToken(findFirst(body, "continuationEndpoint")) ??
    trimmedString(findFirst(body, "nextContinuationData")?.continuation) ??
    trimmedString(findFirst(body, "reloadContinuationData")?.continuation)
  );
}

/** The next page of a browse answer; undefined when it fails (the pages so far are the answer). */
export async function fetchInnertubeContinuation(
  request: InnertubeRequest,
  token: string,
  signal?: AbortSignal,
): Promise<unknown> {
  try {
    return await request("browse", { continuation: token }, { signal });
  } catch {
    rethrowIfAborted(signal);
    return undefined;
  }
}
