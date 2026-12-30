import type { MprisAction } from "../../src/features/mpris";
import type { MprisLogger, MprisWindow } from "./types.js";

export class MprisWindowActions {
  constructor(
    private readonly getMainWindow: () => MprisWindow | null,
    private readonly quit: (() => void) | undefined,
    private readonly logger: MprisLogger,
  ) {}

  public sendAction(action: MprisAction): boolean {
    const win = this.getMainWindow();
    if (!win || win.isDestroyed()) return false;
    try {
      win.webContents.send("mpris:action", action);
      return true;
    } catch (err) {
      this.warn("failed to forward MPRIS action:", err);
      return false;
    }
  }

  public raiseMainWindow(): void {
    const win = this.getMainWindow();
    if (!win || win.isDestroyed()) return;
    try {
      if (win.isMinimized?.()) win.restore?.();
      win.show();
      win.focus();
    } catch (err) {
      this.warn("failed to raise main window:", err);
    }
  }

  public quitApplication(): void {
    setImmediate(() => {
      try {
        this.quit?.();
      } catch (err) {
        this.warn("failed to quit from MPRIS:", err);
      }
    });
  }

  private warn(...args: unknown[]): void {
    this.logger.warn("[mpris]", ...args);
  }
}
