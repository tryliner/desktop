import type {
  ClientPayload,
  PlaybackItem,
  PlaybackPosition,
} from "@/shared/realtime/protocol";
import type { PlayerSnapshot } from "./playbackLink";

const FRAME_BYTES = 13_000;
const DRIFT_MS = 1_200;

export interface Sent extends PlayerSnapshot {
  signature: string;
  at: number;
}

export const signatureOf = (items: PlaybackItem[]) =>
  items.map((item) => `${item.key} ${item.track.id}`).join("\n");

export function differs(sent: Sent, next: Sent): boolean {
  const { positionMs: before, ...known } = sent.state;
  const { positionMs, ...state } = next.state;
  if (JSON.stringify(known) !== JSON.stringify(state)) return true;
  if (sent.settling && !next.settling) return true;
  const expected = known.playing
    ? before + (next.at - sent.at) * known.rate
    : before;
  return Math.abs(positionMs - expected) > DRIFT_MS;
}

export function queueParts(
  items: PlaybackItem[],
  state: PlaybackPosition,
): ClientPayload<"playback.load">[] {
  const size = new TextEncoder();
  const bytes = (value: unknown) =>
    size.encode(JSON.stringify(value)).length + 1;
  const room = FRAME_BYTES - bytes(state);
  const parts: ClientPayload<"playback.load">[] = [];
  let part: PlaybackItem[] = [];
  let used = 0;
  const close = (offset: number) => {
    parts.push({ total: items.length, offset, items: part, state });
    part = [];
    used = 0;
  };
  items.forEach((item, index) => {
    const own = bytes(item);
    if (part.length && used + own > room) close(index - part.length);
    part.push(item);
    used += own;
  });
  if (part.length) close(items.length - part.length);
  return parts;
}
