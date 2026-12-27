import { MPRIS_PATH } from "./constants.js";
import type { MprisBusLike, MprisLogger } from "./types.js";

function ignoreRejection(value: unknown): void {
  if (value && typeof (value as PromiseLike<unknown>).then === "function") {
    void Promise.resolve(value).catch(() => undefined);
  }
}

export function closeMprisConnection(
  bus: MprisBusLike,
  serviceName: string | null,
  errorListener: ((...args: unknown[]) => void) | null,
  logger: MprisLogger,
): void {
  const warn = (...args: unknown[]) => logger.warn("[mpris]", ...args);
  if (errorListener) {
    try {
      bus.removeListener?.("error", errorListener);
    } catch (err) {
      warn("failed to detach D-Bus listener:", err);
    }
  }
  try {
    bus.unexport?.(MPRIS_PATH);
  } catch (err) {
    warn("failed to unexport MPRIS interfaces:", err);
  }
  if (serviceName) {
    try {
      ignoreRejection(bus.releaseName?.(serviceName));
    } catch (err) {
      warn("failed to release MPRIS name:", err);
    }
  }
  try {
    bus.disconnect();
  } catch (err) {
    warn("failed to disconnect D-Bus:", err);
  }
}
