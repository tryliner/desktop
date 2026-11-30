/** Rethrows the reason of an aborted signal; anything else is the caller's to handle. */
export function rethrowIfAborted(signal?: AbortSignal | null): void {
  if (signal?.aborted) throw signal.reason;
}
