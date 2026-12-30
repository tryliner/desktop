import type { MprisServiceAccess } from "./service-access.js";
import type { MprisDbusLoader, MprisLogger } from "./types.js";

export interface MprisConnectionOptions {
  desktopEntry: string;
  processId: number;
  loadDbus: MprisDbusLoader;
  logger: MprisLogger;
  service: MprisServiceAccess;
}
