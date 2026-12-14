import type { WatchedListener } from "@/shared/realtime";
import type { FriendEntry } from "../model/types";

export function isFriendOnline(
  entry: FriendEntry,
  watched: WatchedListener | undefined,
): boolean {
  return watched?.status === "ready" ? watched.online : Boolean(entry.online);
}
