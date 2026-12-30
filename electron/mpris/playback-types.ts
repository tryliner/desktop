import type { MprisAction } from "../../src/features/mpris";
import type { MprisDbusModule } from "./types.js";

export interface CanFlags {
  CanGoNext: boolean;
  CanGoPrevious: boolean;
  CanPlay: boolean;
  CanPause: boolean;
  CanSeek: boolean;
}

export interface MprisPlaybackCallbacks {
  emitChanged(changed: Record<string, unknown>): void;
  emitSeeked(positionUs: number): void;
  sendAction(action: MprisAction): void;
  getDbusModule(): MprisDbusModule | null;
}
