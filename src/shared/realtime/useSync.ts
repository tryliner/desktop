import { useEffect, useRef } from "react";
import type { SyncTopic, WatchKind } from "./protocol";
import { sync, watcher } from "./realtime";
import type { SyncHandler } from "./syncEngine";

export function useSync(topic: SyncTopic, handler: SyncHandler): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => sync.on(topic, (change) => latest.current(change)), [topic]);
}

export function useWatch(
  kind: WatchKind,
  id: string | null,
  onChange: () => void,
): void {
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(
    () => (id ? watcher.watch(kind, id, () => latest.current()) : undefined),
    [kind, id],
  );
}
