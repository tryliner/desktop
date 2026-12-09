import { createVisitorDataStore } from "@liner/ytmusic";
import { logger } from "@/shared/utils/logger";

const store = createVisitorDataStore({
  userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
  log: (message, error) =>
    error
      ? logger.warn("VisitorSession", message, error)
      : logger.info("VisitorSession", message),
});

export function getClientVisitorData(): Promise<string> {
  return store.get();
}

export function resetClientVisitorData(): void {
  store.reset();
}

/** Warms the visitor data up in the background on app launch. */
export function initClientVisitorSession(): void {
  void store.get().catch(() => {});
}
