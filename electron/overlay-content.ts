import type { BrowserWindow } from "electron";
import { bestEffortAsync } from "./best-effort.js";

const READY_FALLBACK_MS = 1_500;
const PRIME_PAINT_WAIT_MS = 600;
const PRIME_SETTLE_MS = 50;

function waitForFrame(win: BrowserWindow, timeoutMs: number): Promise<void> {
  const painted = win.webContents
    .executeJavaScript(
      "new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))",
      false,
    )
    .then(() => undefined)
    .catch(() => undefined);
  return Promise.race([
    painted,
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

export interface OverlayContentHost {
  window: () => BrowserWindow | null;
  wantsVisible: () => boolean;
  reveal: () => void;
}

export class OverlayContent {
  ready = false;
  primed = false;
  priming = false;

  private waiters: Array<() => void> = [];
  private fallbackTimer: NodeJS.Timeout | null = null;

  constructor(private readonly host: OverlayContentHost) {}

  markReady() {
    this.cancelFallback();
    if (this.ready) return;
    this.ready = true;
    this.flushWaiters();
    this.host.reveal();
    const win = this.host.window();
    if (win && !win.isDestroyed()) this.prime(win);
  }

  reset() {
    this.ready = false;
    this.primed = false;
    this.priming = false;
    this.flushWaiters();
  }

  scheduleFallback(win: BrowserWindow) {
    if (this.host.window() !== win || this.ready) return;
    this.cancelFallback();
    this.fallbackTimer = setTimeout(() => {
      this.fallbackTimer = null;
      if (this.host.window() === win) this.markReady();
    }, READY_FALLBACK_MS);
  }

  cancelFallback() {
    if (!this.fallbackTimer) return;
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = null;
  }

  wait(timeoutMs: number): Promise<void> {
    if (this.ready) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      this.waiters.push(done);
    });
  }

  private flushWaiters() {
    const waiters = this.waiters;
    this.waiters = [];
    for (const resolve of waiters) resolve();
  }

  private prime(win: BrowserWindow) {
    if (process.platform !== "win32" || this.primed || this.priming) return;
    if (win.isVisible()) {
      this.primed = true;
      return;
    }
    this.priming = true;
    void (async () => {
      await bestEffortAsync(async () => {
        win.setOpacity(0);
        win.showInactive();
        await waitForFrame(win, PRIME_PAINT_WAIT_MS);
        await new Promise<void>((resolve) =>
          setTimeout(resolve, PRIME_SETTLE_MS),
        );
      });
      this.priming = false;
      if (win.isDestroyed() || this.host.window() !== win) return;
      if (!this.host.wantsVisible()) win.hide();
      win.setOpacity(1);
      this.primed = true;
    })();
  }
}
