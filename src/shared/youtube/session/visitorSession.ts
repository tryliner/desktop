import { createVisitorDataStore } from "@liner/ytmusic";

// the visitor data of the user's own ip (@liner/ytmusic), fetched from sw.js_data and kept 5.5 h
const store = createVisitorDataStore({
  userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
  log: (message, error) =>
    error
      ? console.warn(`[VisitorSession] ${message}`, error)
      : console.info(`[VisitorSession] ${message}`),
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
