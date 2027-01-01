import { logger } from "./logger.js";

export interface ShutdownDeps {
  cleanup: Array<() => void>;
  quit: () => void;
  forceExit: () => void;
  watchdogMs: number;
}

export interface Shutdown {
  isQuitting(): boolean;
  begin(): void;
  quit(): void;
}

export function createShutdown(deps: ShutdownDeps): Shutdown {
  let started = false;

  const begin = () => {
    if (started) return;
    started = true;
    for (const step of deps.cleanup) {
      try {
        step();
      } catch (err) {
        logger.error("shutdown", "cleanup step failed:", err);
      }
    }
    setTimeout(() => {
      logger.warn("shutdown", "graceful quit did not finish, forcing exit");
      deps.forceExit();
    }, deps.watchdogMs);
  };

  return {
    isQuitting: () => started,
    begin,
    quit() {
      begin();
      try {
        deps.quit();
      } catch (err) {
        logger.error("shutdown", "quit failed, forcing exit:", err);
        deps.forceExit();
      }
    },
  };
}
