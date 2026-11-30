import type { PlaybackContext } from "@/shared/contracts";

const MAX_REMEMBERED = 2000;
const WAVE_ORIGIN_PREFIX = "wave:";
const origins = new Map<string, string>();

export function rememberRadioOrigin(trackIds: string[], origin: string): void {
  for (const id of trackIds) {
    origins.delete(id);
    origins.set(id, origin);
  }
  while (origins.size > MAX_REMEMBERED) {
    const oldest = origins.keys().next().value;
    if (oldest === undefined) break;
    origins.delete(oldest);
  }
}

export function radioPlayContext(
  context: PlaybackContext | undefined,
  trackId: string,
): PlaybackContext | undefined {
  if (context?.type === "wave") {
    const batch = waveBatchOf(trackId);
    return batch ? { type: "wave", id: batch } : context;
  }
  if (context?.type !== "radio") return context;
  const origin = origins.get(trackId);
  return origin ? { type: "radio", id: origin } : context;
}

export function waveBatchOf(trackId: string): string | undefined {
  const origin = origins.get(trackId);
  return origin?.startsWith(WAVE_ORIGIN_PREFIX)
    ? origin.slice(WAVE_ORIGIN_PREFIX.length)
    : undefined;
}

export function forgetRadioOrigins(): void {
  origins.clear();
}
