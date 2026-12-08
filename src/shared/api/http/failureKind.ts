export function statusOf(err: unknown): number | undefined {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === "number" ? status : undefined;
}

export function isConnectivityFailure(err: unknown): boolean {
  const status = statusOf(err);
  return status === 0 || (status !== undefined && status >= 500);
}

export function stripQuery(path: string): string {
  const cut = path.indexOf("?");
  return cut === -1 ? path : path.slice(0, cut);
}

export function isPlaybackPath(path: string): boolean {
  return /^\/v1\/tracks\/[^/]+\/(?:playback|lyrics)(?:\/|$)/.test(
    stripQuery(path),
  );
}
