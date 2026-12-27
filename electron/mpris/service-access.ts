import type { MprisAction } from "../../src/features/mpris";
import type { CanFlags } from "./playback-types.js";
import type { MprisDbusModule, MprisDbusVariant } from "./types.js";

export interface MprisServiceAccess {
  readonly identity: string;
  readonly desktopEntry: string;
  readonly playbackStatus: string;
  readonly loopStatus: string;
  readonly rate: number;
  readonly shuffle: boolean;
  readonly volume: number;
  getPositionUs(): number;
  getMetadata(): Record<string, MprisDbusVariant>;
  canFlags(): CanFlags;
  setLoopStatus(value: unknown): void;
  setShuffle(value: unknown): void;
  setVolume(value: unknown): void;
  seekByUs(offset: unknown): void;
  setPositionUs(trackId: unknown, positionUs: unknown): void;
  sendAction(action: MprisAction): void;
  raiseMainWindow(): void;
  quitApplication(): void;
  attachTransport(
    dbus: MprisDbusModule,
    emitChanged: (changed: Record<string, unknown>) => void,
    emitSeeked: (positionUs: number) => void,
  ): void;
  detachTransport(): void;
}

export interface MprisPlayerInterface {
  Seeked(positionUs: number): number;
}
