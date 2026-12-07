import type { ShareEntityType } from "./share";

export interface SharedTarget {
  type: ShareEntityType;
  id: string;
}

const OPEN_SHARED_EVENT = "liner:open-shared";

export function requestOpenShared(target: SharedTarget): void {
  window.dispatchEvent(
    new CustomEvent<SharedTarget>(OPEN_SHARED_EVENT, { detail: target }),
  );
}

export function onOpenSharedRequest(
  handler: (target: SharedTarget) => void,
): () => void {
  const listener = (event: Event) =>
    handler((event as CustomEvent<SharedTarget>).detail);
  window.addEventListener(OPEN_SHARED_EVENT, listener);
  return () => window.removeEventListener(OPEN_SHARED_EVENT, listener);
}
