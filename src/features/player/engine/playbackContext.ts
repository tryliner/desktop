import type { PlaybackContext } from "@/shared/api";

export function parsePlaybackContext(
  context: string | null,
): PlaybackContext | undefined {
  if (!context) return undefined;
  const [rawType = "", ...rest] = context.split(":");
  const type = rawType.slice(0, 64);
  if (!type) return undefined;
  const id = rest.join(":").slice(0, 256);
  return id ? { type, id } : { type };
}
