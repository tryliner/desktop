import type { ShareEntityType } from "./share";

export interface SharedTarget {
  type: ShareEntityType;
  id: string;
}

const sharedListeners = new Set<(target: SharedTarget) => void>();

export function requestOpenShared(target: SharedTarget): void {
  for (const listener of sharedListeners) listener(target);
}

export function onOpenSharedRequest(
  handler: (target: SharedTarget) => void,
): () => void {
  sharedListeners.add(handler);
  return () => {
    sharedListeners.delete(handler);
  };
}
