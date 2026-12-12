import type { BrowserWindow } from "electron";
import type { OverlayStatePayload } from "../src/shared/contracts/overlay";
import {
  readOverlaySettings,
  writeOverlaySettings,
} from "./overlay-settings.js";
import {
  createCompositorBridge,
  type CompositorBridge,
} from "./compositor/index.js";
import { logger } from "./logger.js";
import { bestEffort } from "./best-effort.js";
import { OverlayContent } from "./overlay-content.js";
import { registerOverlayIpc } from "./overlay-ipc.js";
import { OverlayPlacement } from "./overlay-placement.js";
import { OverlayShortcuts } from "./overlay-shortcuts.js";
import {
  CrashGuard,
  createOverlayBrowserWindow,
  loadOverlayRoute,
} from "./overlay-window.js";

export type { OverlayPosition, OverlaySettings } from "./overlay-settings.js";

const SHORTCUT_STATUS_CHANNEL = "shortcuts:status";
const REVEAL_FALLBACK_MS = 2_500;
const TRANSITION_READY_WAIT_MS = 1_200;
const INTENT_IDLE_MS = 60_000;
const IDLE_DESTROY_MS = 3 * 60_000;

export class OverlayManager {
  private mainWindow: BrowserWindow | null = null;
  private overlayWindow: BrowserWindow | null = null;
  private latestState: OverlayStatePayload | null = null;
  private preloadPath: string;
  private rendererDist: string;

  private enabled = true;
  private autoShowOnMinimize = true;
  private autoShowOnBlur = false;
  private autoOpenedOnBlur = false;
  private blurTimer: NodeJS.Timeout | null = null;
  private wasAutoOpened = false;
  private isAuthenticated = false;
  private disposed = false;

  private closeTimeout: NodeJS.Timeout | null = null;
  private compositor: CompositorBridge | null = null;
  private rendererAuthenticated = false;
  private authSource: (() => boolean) | null = null;
  private pendingShow = false;
  private warmTimer: NodeJS.Timeout | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private revealFallbackTimer: NodeJS.Timeout | null = null;
  private readonly crashGuard = new CrashGuard();
  private wantVisible = false;

  private readonly shortcuts = new OverlayShortcuts({
    compositor: () => this.compositor,
    isDisposed: () => this.disposed,
    isEnabled: () => this.enabled,
    isAuthenticated: () => this.isAuthenticated,
    toggleOverlay: () => this.toggleOverlay(),
    focusMainWindow: () => this.focusMainWindow(),
    sendToMain: (action) => this.sendToMain("overlay:action", action),
    publishStatus: (status) => this.sendToMain(SHORTCUT_STATUS_CHANNEL, status),
  });
  private readonly placement = new OverlayPlacement({
    window: () => this.overlayWindow,
    mainWindow: () => this.mainWindow,
    compositor: () => this.compositor,
    wantsVisible: () => this.wantVisible,
    persist: () => this.savePersistedSettings(),
  });
  private readonly content = new OverlayContent({
    window: () => this.overlayWindow,
    wantsVisible: () => this.wantVisible,
    reveal: () => this.reveal(),
  });

  constructor(preloadPath: string, rendererDist: string) {
    this.preloadPath = preloadPath;
    this.rendererDist = rendererDist;
    this.loadPersistedSettings();
    this.registerIpcHandlers();
    this.compositor = createCompositorBridge((action) =>
      this.shortcuts.handleCompositorAction(action),
    );
  }

  private sendToMain(channel: string, payload: unknown) {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    this.mainWindow.webContents.send(channel, payload);
  }

  private focusMainWindow() {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    const win = this.mainWindow;
    const restore = () => {
      if (win.isDestroyed()) return;
      if (win.isMinimized()) {
        win.restore();
      }
      win.show();
      win.focus();
    };
    if (this.focusMainHandler && win.isMinimized())
      this.focusMainHandler(restore);
    else restore();
  }

  private loadPersistedSettings() {
    const stored = readOverlaySettings();
    if (!stored) return;
    const { shortcuts, placement } = this;
    shortcuts.loadMediaBindings(stored.mediaShortcuts);
    this.enabled = stored.enabled ?? this.enabled;
    placement.position = stored.position ?? placement.position;
    shortcuts.toggle = stored.shortcut ?? shortcuts.toggle;
    shortcuts.like = stored.likeShortcut ?? shortcuts.like;
    shortcuts.volumeHoldRepeats =
      stored.volumeHoldRepeats ?? shortcuts.volumeHoldRepeats;
    this.autoShowOnMinimize =
      stored.autoShowOnMinimize ?? this.autoShowOnMinimize;
    placement.alwaysOnTop = stored.alwaysOnTop ?? placement.alwaysOnTop;
    this.autoShowOnBlur = stored.autoShowOnBlur ?? this.autoShowOnBlur;
    placement.rememberPosition =
      stored.rememberPosition ?? placement.rememberPosition;
    if (stored.customPosition) placement.customPosition = stored.customPosition;
  }

  private savePersistedSettings() {
    const { shortcuts, placement } = this;
    writeOverlaySettings({
      enabled: this.enabled,
      position: placement.position,
      shortcut: shortcuts.toggle,
      likeShortcut: shortcuts.like,
      mediaShortcuts: shortcuts.mediaBindings(),
      volumeHoldRepeats: shortcuts.volumeHoldRepeats,
      autoShowOnMinimize: this.autoShowOnMinimize,
      alwaysOnTop: placement.alwaysOnTop,
      autoShowOnBlur: this.autoShowOnBlur,
      rememberPosition: placement.rememberPosition,
      customPosition: placement.customPosition,
    });
  }

  public setMainWindow(win: BrowserWindow | null) {
    this.mainWindow = win;
    if (this.mainWindow) {
      this.mainWindow.on("minimize", () => {
        if (!this.isAuthenticated || !this.enabled || !this.autoShowOnMinimize)
          return;
        this.wasAutoOpened = true;
        setTimeout(() => {
          if (!this.isAuthenticated) return;
          this.showOverlay();
        }, 50);
      });

      this.mainWindow.on("restore", () => {
        if (this.restoreInterceptor?.()) {
          this.wasAutoOpened = false;
          return;
        }
        if (this.wasAutoOpened) {
          this.wasAutoOpened = false;
          this.closeOverlay();
        }
      });

      this.mainWindow.on("closed", () => {
        this.destroy();
      });

      this.mainWindow.on("focus", () => {
        this.noteMainPresence();
        this.cancelBlurShow();
        if (this.autoOpenedOnBlur) {
          this.autoOpenedOnBlur = false;
          this.closeOverlay();
        }
      });
      this.mainWindow.on("blur", () => this.scheduleBlurShow());
    }
  }

  public destroy() {
    this.cancelBlurShow();
    this.placement.stopMoveAnimation();
    if (this.closeTimeout) {
      clearTimeout(this.closeTimeout);
      this.closeTimeout = null;
    }
    this.clearLifecycleTimers();
    this.pendingShow = false;
    this.content.reset();
    this.shortcuts.unregisterAll();
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      bestEffort(() => this.overlayWindow?.destroy());
    }
    this.overlayWindow = null;
    this.mainWindow = null;
  }

  public dispose() {
    this.placement.stopPointerDrag();
    this.disposed = true;
    this.destroy();
    void this.compositor?.dispose();
    this.compositor = null;
  }

  public registerMediaShortcuts() {
    this.shortcuts.registerMedia();
  }

  public registerShortcut(newShortcut?: string) {
    this.shortcuts.registerToggle(newShortcut);
  }

  private scheduleBlurShow() {
    this.cancelBlurShow();
    if (!this.autoShowOnBlur || !this.isAuthenticated || !this.enabled) return;
    this.blurTimer = setTimeout(() => {
      this.blurTimer = null;
      const main = this.mainWindow;
      if (!main || main.isDestroyed() || main.isFocused()) return;
      if (main.isMinimized() || !main.isVisible() || this.isOnScreen()) return;
      this.autoOpenedOnBlur = true;
      this.showOverlay();
    }, 150);
  }

  private cancelBlurShow() {
    if (!this.blurTimer) return;
    clearTimeout(this.blurTimer);
    this.blurTimer = null;
  }

  public getPillBounds(): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    if (
      this.overlayWindow &&
      !this.overlayWindow.isDestroyed() &&
      this.overlayWindow.isVisible()
    ) {
      return this.overlayWindow.getBounds();
    }
    return this.placement.bounds();
  }

  public willShowOnMinimize(): boolean {
    return (
      !this.disposed &&
      this.isAuthenticated &&
      this.enabled &&
      this.autoShowOnMinimize &&
      !this.hasNothingToShow()
    );
  }

  public async openForTransition(
    beforeShow: (win: BrowserWindow) => void,
  ): Promise<BrowserWindow | null> {
    if (this.disposed || !this.isAuthenticated || !this.enabled) return null;
    if (this.hasNothingToShow()) return null;
    this.cancelIdleDestroy();
    if (this.closeTimeout) {
      clearTimeout(this.closeTimeout);
      this.closeTimeout = null;
    }
    const win = this.ensureWindow();
    if (!win) return null;
    beforeShow(win);
    if (!this.content.ready) await this.content.wait(TRANSITION_READY_WAIT_MS);
    if (win.isDestroyed() || this.overlayWindow !== win) return null;
    this.pendingShow = true;
    this.reveal();
    this.wasAutoOpened = true;
    return win;
  }

  public holdForTransition() {
    this.wasAutoOpened = false;
  }

  public warmForMinimize() {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      if (!this.isOnScreen()) this.scheduleIdleDestroy(INTENT_IDLE_MS);
      return;
    }
    this.scheduleWarm();
  }

  public noteMainPresence() {
    if (
      this.overlayWindow &&
      !this.overlayWindow.isDestroyed() &&
      !this.idleTimer &&
      !this.isOnScreen()
    ) {
      this.scheduleIdleDestroy();
    }
  }

  public isReadyForTransition(): boolean {
    const win = this.getWindow();
    const { ready, primed, priming } = this.content;
    return Boolean(win) && ready && primed && !priming;
  }

  public bindAuthSource(
    isSignedIn: () => boolean,
    subscribe: (listener: () => void) => void,
  ) {
    this.authSource = isSignedIn;
    subscribe(() => this.refreshAuth());
    this.refreshAuth();
  }

  public getWindow(): BrowserWindow | null {
    return this.overlayWindow && !this.overlayWindow.isDestroyed()
      ? this.overlayWindow
      : null;
  }

  private focusMainHandler: ((restore: () => void) => void) | null = null;

  public setFocusMainHandler(handler: ((restore: () => void) => void) | null) {
    this.focusMainHandler = handler;
  }

  private restoreInterceptor: (() => boolean) | null = null;

  public setRestoreInterceptor(interceptor: (() => boolean) | null) {
    this.restoreInterceptor = interceptor;
  }

  private hasNothingToShow(): boolean {
    return this.latestState !== null && !this.latestState?.track;
  }

  public showOverlay() {
    if (this.disposed || !this.isAuthenticated || !this.enabled) return;
    if (this.hasNothingToShow()) {
      this.pendingShow = false;
      return;
    }
    this.cancelIdleDestroy();

    if (this.closeTimeout) {
      clearTimeout(this.closeTimeout);
      this.closeTimeout = null;
    }

    this.pendingShow = true;
    if (!this.ensureWindow()) {
      this.pendingShow = false;
      return;
    }
    if (this.content.ready) {
      this.reveal();
      return;
    }
    if (!this.revealFallbackTimer) {
      this.revealFallbackTimer = setTimeout(() => {
        this.revealFallbackTimer = null;
        this.reveal();
      }, REVEAL_FALLBACK_MS);
    }
  }

  private reveal() {
    if (!this.pendingShow) return;
    this.pendingShow = false;
    if (this.revealFallbackTimer) {
      clearTimeout(this.revealFallbackTimer);
      this.revealFallbackTimer = null;
    }
    const win = this.overlayWindow;
    if (!win || win.isDestroyed() || !this.isAuthenticated || !this.enabled)
      return;
    this.wantVisible = true;
    const bounds = this.placement.bounds();
    const currentBounds = win.getBounds();
    if (
      currentBounds.x !== bounds.x ||
      currentBounds.y !== bounds.y ||
      currentBounds.width !== bounds.width ||
      currentBounds.height !== bounds.height
    ) {
      win.setBounds(bounds);
    }
    if (this.latestState) {
      win.webContents.send("overlay:state", this.latestState);
    }
    win.webContents.send("overlay:visibility", true);
    win.setOpacity(1);
    this.content.primed = true;
    this.placement.present();
  }

  private ensureWindow(): BrowserWindow | null {
    if (this.disposed || !this.isAuthenticated || !this.enabled) return null;
    if (this.crashGuard.isCoolingDown()) return null;
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) {
      this.createOverlayWindow();
    }
    return this.overlayWindow && !this.overlayWindow.isDestroyed()
      ? this.overlayWindow
      : null;
  }

  private scheduleWarm(delayMs = 0) {
    if (
      this.disposed ||
      this.compositor ||
      !this.isAuthenticated ||
      !this.enabled ||
      !this.autoShowOnMinimize
    )
      return;
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) return;
    if (this.warmTimer) return;
    this.warmTimer = setTimeout(() => {
      this.warmTimer = null;
      if (!this.autoShowOnMinimize) return;
      if (this.ensureWindow()) this.scheduleIdleDestroy(INTENT_IDLE_MS);
    }, delayMs);
  }

  private isOnScreen(): boolean {
    return Boolean(
      this.overlayWindow &&
      !this.overlayWindow.isDestroyed() &&
      this.wantVisible,
    );
  }

  private cancelIdleDestroy() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleIdleDestroy(delayMs = IDLE_DESTROY_MS) {
    this.cancelIdleDestroy();
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return;
    if (this.autoShowOnMinimize && this.compositor) return;
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      const win = this.overlayWindow;
      if (!win || win.isDestroyed() || this.wantVisible || this.pendingShow)
        return;
      if (this.content.priming) {
        this.scheduleIdleDestroy(delayMs);
        return;
      }
      this.overlayWindow = null;
      this.content.reset();
      bestEffort(() => win.destroy());
    }, delayMs);
  }

  private clearLifecycleTimers() {
    this.content.cancelFallback();
    for (const timer of [
      this.warmTimer,
      this.revealFallbackTimer,
      this.idleTimer,
    ]) {
      if (timer) clearTimeout(timer);
    }
    this.warmTimer = null;
    this.idleTimer = null;
    this.revealFallbackTimer = null;
  }

  private handleRendererGone(win: BrowserWindow, reason: string) {
    if (this.overlayWindow !== win) return;
    logger.warn("overlay", `renderer gone (${reason}), rebuilding the overlay`);
    this.overlayWindow = null;
    this.content.reset();
    bestEffort(() => win.destroy());
    if (this.crashGuard.recordCrash()) {
      logger.error(
        "overlay",
        "renderer keeps crashing, not rebuilding it for now",
      );
      this.pendingShow = false;
      this.clearLifecycleTimers();
      return;
    }
    if (this.pendingShow) this.showOverlay();
  }

  public toggleOverlay(): boolean {
    if (!this.isAuthenticated || !this.enabled) {
      this.closeOverlay();
      return false;
    }

    this.wasAutoOpened = false;
    if (
      this.overlayWindow &&
      !this.overlayWindow.isDestroyed() &&
      this.overlayWindow.isVisible() &&
      !this.closeTimeout
    ) {
      this.closeOverlay();
      return false;
    }
    if (this.hasNothingToShow()) return false;
    this.showOverlay();
    return true;
  }

  public closeOverlay() {
    this.placement.stopPointerDrag();
    this.wasAutoOpened = false;
    this.autoOpenedOnBlur = false;
    this.pendingShow = false;
    this.wantVisible = false;
    if (this.revealFallbackTimer) {
      clearTimeout(this.revealFallbackTimer);
      this.revealFallbackTimer = null;
    }
    if (this.closeTimeout) {
      clearTimeout(this.closeTimeout);
      this.closeTimeout = null;
    }

    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      if (this.overlayWindow.isVisible()) {
        this.overlayWindow.webContents.send("overlay:visibility", false);
        this.closeTimeout = setTimeout(() => {
          if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
            this.overlayWindow.hide();
          }
          this.closeTimeout = null;
        }, 90);
      } else {
        this.overlayWindow.hide();
      }
    }
    this.scheduleIdleDestroy();
  }

  private setAuthenticated(authenticated: boolean) {
    this.rendererAuthenticated = Boolean(authenticated);
    this.refreshAuth();
  }

  private refreshAuth() {
    this.isAuthenticated =
      this.rendererAuthenticated || Boolean(this.authSource?.());
    if (!this.isAuthenticated) this.closeOverlay();
  }

  private createOverlayWindow() {
    if (this.disposed || !this.isAuthenticated || !this.enabled) return;
    this.placement.resetLyricsTray();

    this.overlayWindow = createOverlayBrowserWindow({
      bounds: this.placement.bounds(),
      alwaysOnTop: this.placement.alwaysOnTop,
      preloadPath: this.preloadPath,
    });

    const win = this.overlayWindow;
    this.content.reset();
    win.webContents.on("render-process-gone", (_event, details) =>
      this.handleRendererGone(win, details.reason),
    );
    win.webContents.on("did-finish-load", () =>
      this.content.scheduleFallback(win),
    );

    loadOverlayRoute(win, this.rendererDist);

    this.overlayWindow.webContents.on("did-finish-load", () => {
      if (
        this.latestState &&
        this.overlayWindow &&
        !this.overlayWindow.isDestroyed()
      ) {
        this.overlayWindow.webContents.send("overlay:state", this.latestState);
      }
    });

    this.overlayWindow.on("page-title-updated", (event) =>
      event.preventDefault(),
    );

    this.overlayWindow.on("closed", () => {
      if (this.overlayWindow !== win) return;
      this.overlayWindow = null;
      this.content.reset();
    });
  }

  private receiveState(state: OverlayStatePayload) {
    this.latestState = state;
    if (this.hasNothingToShow()) {
      if (this.pendingShow || this.isOnScreen()) this.closeOverlay();
      return;
    }

    if (this.isOnScreen()) {
      this.overlayWindow!.webContents.send("overlay:state", state);
    }
  }

  private setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!this.enabled) {
      this.closeOverlay();
      this.shortcuts.unregisterToggle();
    } else {
      this.shortcuts.registerToggle();
    }
  }

  private setAutoShowOnMinimize(enabled: boolean) {
    this.autoShowOnMinimize = enabled;
    if (!this.isOnScreen()) this.scheduleIdleDestroy();
  }

  private setAutoShowOnBlur(enabled: boolean) {
    this.autoShowOnBlur = enabled;
    if (!this.autoShowOnBlur) this.cancelBlurShow();
  }

  private registerIpcHandlers() {
    registerOverlayIpc({
      shortcuts: this.shortcuts,
      placement: this.placement,
      window: () => this.getWindow(),
      isAuthenticated: () => this.isAuthenticated,
      isOnScreen: () => this.isOnScreen(),
      latestState: () => this.latestState,
      setAuthenticated: (authenticated) => this.setAuthenticated(authenticated),
      markContentReady: () => this.content.markReady(),
      receiveState: (state) => this.receiveState(state),
      toggleOverlay: () => this.toggleOverlay(),
      closeOverlay: () => this.closeOverlay(),
      focusMainWindow: () => this.focusMainWindow(),
      sendToMain: (action) => this.sendToMain("overlay:action", action),
      setEnabled: (enabled) => this.setEnabled(enabled),
      setAutoShowOnMinimize: (enabled) => this.setAutoShowOnMinimize(enabled),
      setAutoShowOnBlur: (enabled) => this.setAutoShowOnBlur(enabled),
      persist: () => this.savePersistedSettings(),
    });
  }
}
