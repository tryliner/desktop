import type { MprisDbusModule, MprisLogger } from "./types.js";

export class MprisTransport {
  private dbusModule: MprisDbusModule | null = null;
  private emitChanged: ((changed: Record<string, unknown>) => void) | null =
    null;
  private emitSeeked: ((positionUs: number) => void) | null = null;

  constructor(private readonly logger: MprisLogger) {}

  public get module(): MprisDbusModule | null {
    return this.dbusModule;
  }

  public attach(
    dbus: MprisDbusModule,
    emitChanged: (changed: Record<string, unknown>) => void,
    emitSeeked: (positionUs: number) => void,
  ): void {
    this.dbusModule = dbus;
    this.emitChanged = emitChanged;
    this.emitSeeked = emitSeeked;
  }

  public detach(): void {
    this.dbusModule = null;
    this.emitChanged = null;
    this.emitSeeked = null;
  }

  public emitPropertiesChanged(changed: Record<string, unknown>): void {
    if (!this.emitChanged || Object.keys(changed).length === 0) return;
    try {
      this.emitChanged(changed);
    } catch (err) {
      this.warn("failed to emit PropertiesChanged:", err);
    }
  }

  public emitSeekedPosition(positionUs: number): void {
    if (!this.emitSeeked) return;
    try {
      this.emitSeeked(positionUs);
    } catch (err) {
      this.warn("failed to emit Seeked:", err);
    }
  }

  private warn(...args: unknown[]): void {
    this.logger.warn("[mpris]", ...args);
  }
}
