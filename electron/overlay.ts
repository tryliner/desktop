import { BrowserWindow, screen, globalShortcut, app } from "electron";
import type {
  OverlayAction,
  OverlayStatePayload,
} from "../src/features/overlay/contracts";
import { confineToApp, handleTrusted, onTrusted } from "./ipc-guard.js";
import path from "node:path";
import fs from "node:fs";
import {
  createCompositorBridge,
  type CompositorBridge,
} from "./compositor/index.js";
import {
  MEDIA_SHORTCUT_ACTIONS,
  MediaShortcuts,
  REPEATABLE_MEDIA_ACTIONS,
  createHeldKeyFilter,
  mediaActionFromCompositor,
  sanitizeMediaBindings,
  type MediaShortcutAction,
  type MediaShortcutBindings,
  type ShortcutRegistrationState,
} from "./mediaShortcuts.js";

export type OverlayPosition = "top-left" | "top-center" | "top-right";

const OVERLAY_TITLE = "Liner Overlay";
const OVERLAY_MARGIN = 20;
const TOGGLE_ACTION = "toggle-overlay";
const LIKE_ACTION = "like-track";
const COMPOSITOR_SETTLE_MS = 300;
const SEEK_STEP_MS = 5_000;
const SHORTCUT_STATUS_CHANNEL = "shortcuts:status";

export type GlobalShortcutStatus = Partial<
  Record<
    MediaShortcutAction | "toggleOverlay" | "quickLikeSong",
    ShortcutRegistrationState
  >
>;

const MEDIA_OVERLAY_ACTIONS: Record<
  Exclude<MediaShortcutAction, "showMainWindow" | "toggleOverlayClickThrough">,
  { type: string; payload?: Record<string, unknown> }
> = {
  playPause: { type: "togglePlay" },
  nextTrack: { type: "next" },
  prevTrack: { type: "prev" },
  seekForward: { type: "seekBy", payload: { deltaMs: SEEK_STEP_MS } },
  seekBackward: { type: "seekBy", payload: { deltaMs: -SEEK_STEP_MS } },
  volumeUp: { type: "volumeUp" },
  volumeDown: { type: "volumeDown" },
  toggleMute: { type: "toggleMute" },
};

export interface OverlaySettings {
  enabled: boolean;
  position: OverlayPosition;
  shortcut: string;
  likeShortcut?: string;
  mediaShortcuts?: MediaShortcutBindings;
  volumeHoldRepeats?: boolean;
  autoShowOnMinimize: boolean;
  alwaysOnTop: boolean;
  autoShowOnBlur?: boolean;
  rememberPosition?: boolean;
  customPosition?: { x: number; y: number } | null;
  clickThrough?: boolean;
}

const CYRILLIC_TO_QWERTY: Record<string, string> = {
  й: "Q",
  ц: "W",
  у: "E",
  к: "R",
  е: "T",
  н: "Y",
  г: "U",
  ш: "I",
  щ: "O",
  з: "P",
  х: "[",
  ъ: "]",
  ф: "A",
  ы: "S",
  в: "D",
  а: "F",
  п: "G",
  р: "H",
  о: "J",
  л: "K",
  д: "L",
  ж: ";",
  э: "'",
  я: "Z",
  ч: "X",
  с: "C",
  м: "V",
  и: "B",
  т: "N",
  ь: "M",
  б: ",",
  ю: ".",
  ё: "`",
  і: "S",
  ї: "]",
  є: "'",
  ґ: "\\",
};

function normalizeShortcut(raw: string): string {
  if (!raw) return "";
  const parts = raw
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  const normalized: string[] = [];
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (
      lower === "control" ||
      lower === "ctrl" ||
      lower === "commandorcontrol"
    ) {
      normalized.push("Control");
    } else if (lower === "alt" || lower === "option") {
      normalized.push("Alt");
    } else if (lower === "shift") {
      normalized.push("Shift");
    } else if (lower === "command" || lower === "cmd" || lower === "meta") {
      normalized.push("Command");
    } else if (CYRILLIC_TO_QWERTY[lower]) {
      normalized.push(CYRILLIC_TO_QWERTY[lower]);
    } else if (lower === "space") {
      normalized.push("Space");
    } else if (lower === "plus" || lower === "+") {
      normalized.push("Plus");
    } else {
      normalized.push(part.toUpperCase());
    }
  }
  return normalized.join("+");
}

const REVEAL_FALLBACK_MS = 2_500;
// the page loaded but never said it is ready (a script failed): show it anyway
const READY_FALLBACK_MS = 1_500;
const TRANSITION_READY_WAIT_MS = 1_200;
// the overlay window: the 48px card with 4px around it, and the lyrics tray below when shown
const OVERLAY_HEIGHT = 56;
const LYRICS_TRAY_HEIGHT = 30;
// how often a pointer drag of the overlay follows the cursor (~120 fps)
const POINTER_DRAG_INTERVAL_MS = 8;
const CRASH_WINDOW_MS = 60_000;
const MAX_CRASHES_PER_WINDOW = 3;
const PRIME_PAINT_WAIT_MS = 600;
const PRIME_SETTLE_MS = 50;
// a hidden overlay is a whole second renderer (~150 MB), so it is not kept warm
// all the time: it is built when the user heads for minimize (pointer on the
// window controls) and dropped again if they did not minimize after all.
// a cold start renders in ~300 ms, so minimizing without that hint still works
const INTENT_IDLE_MS = 60_000;
// after the overlay was on screen it stays around a little longer, the user
// tends to bring it back soon
const IDLE_DESTROY_MS = 3 * 60_000;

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

export class OverlayManager {
  private mainWindow: BrowserWindow | null = null;
  private overlayWindow: BrowserWindow | null = null;
  private latestState: OverlayStatePayload | null = null;
  private preloadPath: string;
  private rendererDist: string;

  private enabled = true;
  private position: OverlayPosition = "top-center";
  private shortcut = "Alt+Shift+O";
  private likeShortcut = "Alt+Shift+L";
  private shortcutsPaused = false;
  private currentRegisteredShortcut: string | null = null;
  private currentRegisteredLikeShortcut: string | null = null;
  private readonly mediaShortcuts = new MediaShortcuts(
    () => this.compositor,
    (action) => this.handleMediaShortcut(action),
    (action, state) => this.setShortcutStatus(action, state),
  );
  private shortcutStatus: GlobalShortcutStatus = {};
  private volumeHoldRepeats = true;
  private readonly heldKeys = createHeldKeyFilter((action) =>
    this.dispatchMediaShortcut(action as MediaShortcutAction),
  );
  private autoShowOnMinimize = true;
  private autoShowOnBlur = false;
  private autoOpenedOnBlur = false;
  private blurTimer: NodeJS.Timeout | null = null;
  private rememberPosition = false;
  private customPosition: { x: number; y: number } | null = null;
  private alwaysOnTop = true;
  private clickThrough = false;
  private wasAutoOpened = false;
  private isAuthenticated = false;
  // set once the app is quitting: nothing may create a window or grab a shortcut again
  private disposed = false;

  private moveAnimationTimer: NodeJS.Timeout | null = null;
  private pointerDragTimer: NodeJS.Timeout | null = null;
  private lyricsTrayOpen = false;
  private currentAnimatedX: number | null = null;
  private closeTimeout: NodeJS.Timeout | null = null;
  private compositor: CompositorBridge | null = null;
  private rendererAuthenticated = false;
  private authSource: (() => boolean) | null = null;
  private contentReady = false;
  private pendingShow = false;
  private readyWaiters: Array<() => void> = [];
  private warmTimer: NodeJS.Timeout | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private readyFallbackTimer: NodeJS.Timeout | null = null;
  private revealFallbackTimer: NodeJS.Timeout | null = null;
  private crashTimes: number[] = [];
  private crashCooldownUntil = 0;
  private primed = false;
  private priming = false;
  private wantVisible = false;

  constructor(preloadPath: string, rendererDist: string) {
    this.preloadPath = preloadPath;
    this.rendererDist = rendererDist;
    this.loadPersistedSettings();
    this.registerIpcHandlers();
    this.compositor = createCompositorBridge((action) =>
      this.handleCompositorAction(action),
    );
  }

  private handleCompositorAction(action: string) {
    if (action === TOGGLE_ACTION) {
      if (this.isAuthenticated && this.enabled) this.toggleOverlay();
      return;
    }
    if (action === LIKE_ACTION) {
      this.triggerLike();
      return;
    }
    const media = mediaActionFromCompositor(action);
    if (media) this.handleMediaShortcut(media);
  }

  private handleMediaShortcut(action: MediaShortcutAction) {
    if (!this.isAuthenticated) return;
    if (!this.volumeHoldRepeats && REPEATABLE_MEDIA_ACTIONS.includes(action)) {
      this.heldKeys(action, Date.now());
      return;
    }
    this.dispatchMediaShortcut(action);
  }

  private dispatchMediaShortcut(action: MediaShortcutAction) {
    if (!this.isAuthenticated) return;
    if (action === "showMainWindow") {
      this.focusMainWindow();
      return;
    }
    if (action === "toggleOverlayClickThrough") {
      if (this.enabled) this.toggleClickThrough();
      return;
    }
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    this.mainWindow.webContents.send(
      "overlay:action",
      MEDIA_OVERLAY_ACTIONS[action],
    );
  }

  public getShortcutStatus(): GlobalShortcutStatus {
    return { ...this.shortcutStatus };
  }

  private setShortcutStatus(
    key: keyof GlobalShortcutStatus,
    state: ShortcutRegistrationState | null,
  ) {
    if ((this.shortcutStatus[key] ?? null) === state) return;
    const next = { ...this.shortcutStatus };
    if (state) next[key] = state;
    else delete next[key];
    this.shortcutStatus = next;
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(SHORTCUT_STATUS_CHANNEL, next);
    }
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

  private triggerLike() {
    if (!this.isAuthenticated) return;
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send("overlay:action", {
        type: "like",
        payload: { fromGlobalShortcut: true },
      } satisfies OverlayAction);
    }
  }

  private placeWithCompositor(): Promise<boolean> {
    if (!this.compositor) return Promise.resolve(false);
    const { width, height } = this.getWindowBounds();
    return this.compositor.placeOverlay({
      title: OVERLAY_TITLE,
      width,
      height,
      anchor: this.position,
      pinned: this.alwaysOnTop,
      margin: OVERLAY_MARGIN,
    });
  }

  private revealWindow() {
    const win = this.overlayWindow;
    if (!win || win.isDestroyed()) return;
    if (this.clickThrough) {
      this.applyClickThrough();
    }
    const compositor = this.compositor;
    if (!compositor) {
      win.showInactive();
      this.applyAlwaysOnTop();
      return;
    }
    void compositor.captureFocus().finally(() => {
      if (win.isDestroyed()) return;
      if (this.clickThrough) {
        this.applyClickThrough();
      }
      win.showInactive();
      void this.placeWithCompositor().then(() => {
        setTimeout(() => {
          if (!win.isDestroyed() && win.isVisible()) {
            void this.placeWithCompositor();
          }
        }, COMPOSITOR_SETTLE_MS);
      });
    });
  }

  private getSettingsFilePath(): string {
    try {
      return path.join(app.getPath("userData"), "overlay-settings.json");
    } catch {
      return "";
    }
  }

  private loadPersistedSettings() {
    try {
      const filePath = this.getSettingsFilePath();
      if (filePath && fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf-8");
        const data = JSON.parse(raw);
        if (typeof data.enabled === "boolean") this.enabled = data.enabled;
        if (
          data.position === "top-left" ||
          data.position === "top-center" ||
          data.position === "top-right"
        ) {
          this.position = data.position;
        }
        if (typeof data.shortcut === "string" && data.shortcut.trim()) {
          this.shortcut = data.shortcut.trim();
        }
        if (typeof data.likeShortcut === "string" && data.likeShortcut.trim()) {
          this.likeShortcut = data.likeShortcut.trim();
        }
        this.mediaShortcuts.setBindings(
          sanitizeMediaBindings(data.mediaShortcuts, normalizeShortcut),
        );
        if (typeof data.volumeHoldRepeats === "boolean") {
          this.volumeHoldRepeats = data.volumeHoldRepeats;
        }
        if (typeof data.autoShowOnMinimize === "boolean") {
          this.autoShowOnMinimize = data.autoShowOnMinimize;
        }
        if (typeof data.alwaysOnTop === "boolean") {
          this.alwaysOnTop = data.alwaysOnTop;
        }
        if (typeof data.autoShowOnBlur === "boolean") {
          this.autoShowOnBlur = data.autoShowOnBlur;
        }
        if (typeof data.rememberPosition === "boolean") {
          this.rememberPosition = data.rememberPosition;
        }
        if (typeof data.clickThrough === "boolean") {
          this.clickThrough = data.clickThrough;
        }
        const saved = data.customPosition;
        if (
          this.rememberPosition &&
          saved &&
          Number.isFinite(saved.x) &&
          Number.isFinite(saved.y)
        ) {
          this.customPosition = { x: saved.x, y: saved.y };
        }
      }
    } catch (e) {
      console.warn("[overlay] Could not read overlay-settings.json:", e);
    }
  }

  public getSettings(): OverlaySettings {
    return {
      enabled: this.enabled,
      position: this.position,
      shortcut: this.shortcut,
      likeShortcut: this.likeShortcut,
      mediaShortcuts: this.mediaShortcuts.getBindings(),
      volumeHoldRepeats: this.volumeHoldRepeats,
      autoShowOnMinimize: this.autoShowOnMinimize,
      alwaysOnTop: this.alwaysOnTop,
      autoShowOnBlur: this.autoShowOnBlur,
      rememberPosition: this.rememberPosition,
      customPosition: this.customPosition,
      clickThrough: this.clickThrough,
    };
  }

  private savePersistedSettings() {
    try {
      const filePath = this.getSettingsFilePath();
      if (!filePath) return;
      const data = this.getSettings();
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
    } catch (e) {
      console.warn("[overlay] Could not write overlay-settings.json:", e);
    }
  }

  private broadcastOverlaySettings(patch: Partial<OverlaySettings>) {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send("overlay:settings-changed", patch);
    }
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send("overlay:settings-changed", patch);
    }
  }

  private applyClickThrough() {
    const win = this.overlayWindow;
    if (!win || win.isDestroyed()) return;
    if (this.clickThrough) {
      this.stopPointerDrag();
      try {
        win.setIgnoreMouseEvents(true, { forward: true });
      } catch {}
      try {
        win.setFocusable(false);
      } catch {}
      return;
    }
    try {
      win.setIgnoreMouseEvents(false);
    } catch {}
    try {
      win.setFocusable(true);
    } catch {}
  }

  public toggleClickThrough(): boolean {
    this.clickThrough = !this.clickThrough;
    this.applyClickThrough();
    this.savePersistedSettings();
    this.broadcastOverlaySettings({ clickThrough: this.clickThrough });
    return this.clickThrough;
  }

  public setMainWindow(win: BrowserWindow | null) {
    this.mainWindow = win;
    if (this.mainWindow) {
      this.mainWindow.on("minimize", () => {
        if (!this.isAuthenticated || !this.enabled || !this.autoShowOnMinimize)
          return;
        this.wasAutoOpened = true;
        // Small delay so the OS completes window minimization and activates
        // the underlying window (e.g. fullscreen browser) before overlay displays and elevates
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
    this.stopMoveAnimation();
    if (this.closeTimeout) {
      clearTimeout(this.closeTimeout);
      this.closeTimeout = null;
    }
    this.clearLifecycleTimers();
    this.pendingShow = false;
    this.resetContentReady();
    this.unregisterShortcut();
    this.unregisterLikeShortcut();
    this.mediaShortcuts.unregister();
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      try {
        this.overlayWindow.destroy();
      } catch {}
    }
    this.overlayWindow = null;
    this.mainWindow = null;
  }

  /** permanent teardown for app quit; unlike destroy() nothing can revive the overlay afterwards */
  public dispose() {
    this.stopPointerDrag();
    this.disposed = true;
    this.destroy();
    void this.compositor?.dispose();
    this.compositor = null;
  }

  public pauseShortcuts(paused: boolean) {
    if (this.shortcutsPaused === paused) return;
    this.shortcutsPaused = paused;
    if (paused) {
      this.unregisterShortcut();
      this.unregisterLikeShortcut();
      this.mediaShortcuts.unregister();
    } else {
      if (this.enabled) {
        this.registerShortcut();
      } else {
        this.registerLikeShortcut();
      }
      this.registerMediaShortcuts();
    }
  }

  public registerMediaShortcuts() {
    if (this.disposed || this.shortcutsPaused) return;
    this.mediaShortcuts.register();
  }

  public registerShortcut(newShortcut?: string) {
    if (this.disposed) return;
    if (newShortcut) {
      this.shortcut = normalizeShortcut(newShortcut);
    } else if (this.shortcut) {
      this.shortcut = normalizeShortcut(this.shortcut);
    }

    this.unregisterShortcut();

    if (this.shortcutsPaused) return;
    if (!this.enabled || !this.shortcut) {
      this.setShortcutStatus("toggleOverlay", null);
      return;
    }

    const shortcut = this.shortcut;
    if (this.compositor) {
      void this.compositor.bindShortcut(TOGGLE_ACTION, shortcut).then((ok) => {
        if (this.disposed || this.shortcut !== shortcut) return;
        if (ok) this.setShortcutStatus("toggleOverlay", "ok");
        else this.registerGlobalToggle();
      });
    } else {
      this.registerGlobalToggle();
    }

    // Ensure like shortcut is also active
    this.registerLikeShortcut();
  }

  private registerGlobalToggle() {
    try {
      const ok = globalShortcut.register(this.shortcut, () => {
        if (!this.isAuthenticated || !this.enabled) return;
        this.toggleOverlay();
      });
      if (ok) {
        this.currentRegisteredShortcut = this.shortcut;
      } else {
        console.warn(
          "[overlay] Failed to register global shortcut:",
          this.shortcut,
        );
      }
      this.setShortcutStatus("toggleOverlay", ok ? "ok" : "taken");
    } catch (e) {
      console.error("[overlay] Error registering global shortcut:", e);
      this.setShortcutStatus("toggleOverlay", "invalid");
    }
  }

  public unregisterShortcut() {
    if (this.compositor) void this.compositor.unbindShortcut(TOGGLE_ACTION);
    if (this.currentRegisteredShortcut) {
      try {
        globalShortcut.unregister(this.currentRegisteredShortcut);
      } catch {}
      this.currentRegisteredShortcut = null;
    }
    if (this.shortcut) {
      try {
        globalShortcut.unregister(this.shortcut);
      } catch {}
    }
  }

  public registerLikeShortcut(newShortcut?: string) {
    if (this.disposed) return;
    if (newShortcut) {
      this.likeShortcut = normalizeShortcut(newShortcut);
    } else if (this.likeShortcut) {
      this.likeShortcut = normalizeShortcut(this.likeShortcut);
    }

    this.unregisterLikeShortcut();

    if (this.shortcutsPaused) return;
    if (!this.likeShortcut) {
      this.setShortcutStatus("quickLikeSong", null);
      return;
    }

    if (this.compositor) {
      const likeShortcut = this.likeShortcut;
      void this.compositor
        .bindShortcut(LIKE_ACTION, likeShortcut)
        .then((ok) => {
          if (this.disposed || this.likeShortcut !== likeShortcut) return;
          if (ok) this.setShortcutStatus("quickLikeSong", "ok");
          else this.registerGlobalLike();
        });
      return;
    }

    this.registerGlobalLike();
  }

  private registerGlobalLike() {
    if (!this.likeShortcut) return;
    try {
      const ok = globalShortcut.register(this.likeShortcut, () =>
        this.triggerLike(),
      );
      if (ok) {
        this.currentRegisteredLikeShortcut = this.likeShortcut;
      } else {
        console.warn(
          "[overlay] Failed to register global like shortcut:",
          this.likeShortcut,
        );
      }
      this.setShortcutStatus("quickLikeSong", ok ? "ok" : "taken");
    } catch (e) {
      console.error("[overlay] Error registering global like shortcut:", e);
      this.setShortcutStatus("quickLikeSong", "invalid");
    }
  }

  public unregisterLikeShortcut() {
    if (this.compositor) void this.compositor.unbindShortcut(LIKE_ACTION);
    if (this.currentRegisteredLikeShortcut) {
      try {
        globalShortcut.unregister(this.currentRegisteredLikeShortcut);
      } catch {}
      this.currentRegisteredLikeShortcut = null;
    }
    if (this.likeShortcut) {
      try {
        globalShortcut.unregister(this.likeShortcut);
      } catch {}
    }
  }

  private getTargetHeight(): number {
    return OVERLAY_HEIGHT + (this.lyricsTrayOpen ? LYRICS_TRAY_HEIGHT : 0);
  }

  /**
   * The page shows its lyrics tray under the card: the window grows down to hold it (the card
   * stays where it is) before the tray slides out, and shrinks back once it has slid in.
   */
  private setLyricsTray(open: boolean) {
    if (this.lyricsTrayOpen === open) return;
    this.lyricsTrayOpen = open;
    const win = this.overlayWindow;
    if (!win || win.isDestroyed()) return;
    if (this.compositor) {
      if (win.isVisible()) void this.placeWithCompositor();
      return;
    }
    const bounds = win.getBounds();
    const height = this.getTargetHeight();
    if (bounds.height !== height) win.setBounds({ ...bounds, height });
  }

  private getWindowBounds(width = 320, height?: number) {
    let targetDisplay = screen.getPrimaryDisplay();
    try {
      if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
        targetDisplay = screen.getDisplayMatching(
          this.overlayWindow.getBounds(),
        );
      } else if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        targetDisplay = screen.getDisplayMatching(this.mainWindow.getBounds());
      }
    } catch {
      targetDisplay = screen.getPrimaryDisplay();
    }

    const finalHeight = height ?? this.getTargetHeight();
    const remembered = this.rememberPosition ? this.customPosition : null;
    if (remembered) {
      const display = screen.getDisplayMatching({
        ...remembered,
        width,
        height: finalHeight,
      });
      const area = display.workArea;
      return {
        x: Math.round(
          Math.min(Math.max(remembered.x, area.x), area.x + area.width - width),
        ),
        y: Math.round(
          Math.min(
            Math.max(remembered.y, area.y),
            area.y + area.height - finalHeight,
          ),
        ),
        width,
        height: finalHeight,
      };
    }

    const { workArea } = targetDisplay;
    const padding = 20;

    let x: number;
    const y = Math.round(workArea.y + padding);

    switch (this.position) {
      case "top-left":
        x = Math.round(workArea.x + padding);
        break;
      case "top-right":
        x = Math.round(workArea.x + workArea.width - width - padding);
        break;
      case "top-center":
      default:
        x = Math.round(workArea.x + (workArea.width - width) / 2);
        break;
    }

    return { x, y, width, height: finalHeight };
  }

  private stopMoveAnimation() {
    if (this.moveAnimationTimer) {
      clearInterval(this.moveAnimationTimer);
      this.moveAnimationTimer = null;
    }
  }

  /**
   * Moves the window with the cursor until the page says the button is up. On Windows the page
   * drags the overlay this way instead of an app-region: a drag region is window frame to the
   * system, so the wheel and hover over it never reach the page (no scrubbing on scroll).
   */
  private startPointerDrag() {
    const win = this.overlayWindow;
    if (!win || win.isDestroyed() || this.compositor || this.clickThrough)
      return;
    this.stopPointerDrag();
    this.stopMoveAnimation();
    this.currentAnimatedX = null;
    const start = win.getBounds();
    const cursor = screen.getCursorScreenPoint();
    const offsetX = cursor.x - start.x;
    const offsetY = cursor.y - start.y;
    this.pointerDragTimer = setInterval(() => {
      if (win.isDestroyed() || !win.isVisible()) {
        this.stopPointerDrag();
        return;
      }
      const point = screen.getCursorScreenPoint();
      const x = point.x - offsetX;
      const y = point.y - offsetY;
      const current = win.getBounds();
      if (current.x === x && current.y === y) return;
      // the size each time: setPosition across monitors of other scales can resize it (the
      // height is the target one, the lyrics tray may open or close during a drag)
      win.setBounds({
        x,
        y,
        width: start.width,
        height: this.getTargetHeight(),
      });
    }, POINTER_DRAG_INTERVAL_MS);
  }

  private stopPointerDrag() {
    if (!this.pointerDragTimer) return;
    clearInterval(this.pointerDragTimer);
    this.pointerDragTimer = null;
    this.rememberDraggedPosition();
  }

  private rememberDraggedPosition() {
    const win = this.overlayWindow;
    if (!this.rememberPosition || !win || win.isDestroyed()) return;
    const { x, y } = win.getBounds();
    this.customPosition = { x, y };
    this.savePersistedSettings();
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

  private animateWindowBounds(
    targetBounds: { x: number; y: number; width: number; height: number },
    durationMs = 140,
  ) {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return;

    this.stopMoveAnimation();

    const startX = this.currentAnimatedX ?? this.overlayWindow.getBounds().x;

    if (startX === targetBounds.x) {
      this.currentAnimatedX = null;
      return;
    }

    const startTime = performance.now();
    // Cubic ease out: 1 - Math.pow(1 - t, 3)
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    const interval = 8;

    this.moveAnimationTimer = setInterval(() => {
      if (!this.overlayWindow || this.overlayWindow.isDestroyed()) {
        this.stopMoveAnimation();
        this.currentAnimatedX = null;
        return;
      }

      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = easeOutCubic(progress);

      const currentX = Math.round(startX + (targetBounds.x - startX) * eased);
      this.currentAnimatedX = currentX;

      this.overlayWindow.setBounds({
        x: currentX,
        y: targetBounds.y,
        width: targetBounds.width,
        height: targetBounds.height,
      });

      if (progress >= 1) {
        this.stopMoveAnimation();
        this.currentAnimatedX = null;
        this.overlayWindow.setBounds(targetBounds);
      }
    }, interval);
  }

  /** where the overlay pill sits (or will sit) on screen, in dip */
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
    return this.getWindowBounds();
  }

  /** minimizing the main window will bring the overlay up */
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
    if (!this.contentReady) await this.waitForContent(TRANSITION_READY_WAIT_MS);
    if (win.isDestroyed() || this.overlayWindow !== win) return null;
    this.pendingShow = true;
    this.reveal();
    this.wasAutoOpened = true;
    return win;
  }

  public holdForTransition() {
    this.wasAutoOpened = false;
  }

  /** the pointer is on the window controls: build the overlay ahead of a minimize */
  public warmForMinimize() {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      // already built: keep it for another minute from this hint on
      if (!this.isOnScreen()) this.scheduleIdleDestroy(INTENT_IDLE_MS);
      return;
    }
    this.scheduleWarm();
  }

  public noteMainPresence() {
    // never builds the overlay, only makes sure a hidden one is not left behind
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
    return Boolean(win) && this.contentReady && this.primed && !this.priming;
  }

  private primeSurface(win: BrowserWindow) {
    if (process.platform !== "win32" || this.primed || this.priming) return;
    if (win.isVisible()) {
      this.primed = true;
      return;
    }
    this.priming = true;
    void (async () => {
      try {
        win.setOpacity(0);
        win.showInactive();
        await waitForFrame(win, PRIME_PAINT_WAIT_MS);
        await new Promise<void>((resolve) =>
          setTimeout(resolve, PRIME_SETTLE_MS),
        );
      } catch {}
      this.priming = false;
      if (win.isDestroyed() || this.overlayWindow !== win) return;
      if (!this.wantVisible) win.hide();
      win.setOpacity(1);
      this.primed = true;
    })();
  }

  public bindAuthSource(
    isSignedIn: () => boolean,
    subscribe: (listener: () => void) => void,
  ) {
    this.authSource = isSignedIn;
    subscribe(() => this.refreshAuth());
    this.refreshAuth();
  }

  /** the overlay window, when it exists */
  public getWindow(): BrowserWindow | null {
    return this.overlayWindow && !this.overlayWindow.isDestroyed()
      ? this.overlayWindow
      : null;
  }

  // main installs this to animate the window back out of the overlay (F in the overlay)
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
    if (this.contentReady) {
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
    const bounds = this.getWindowBounds();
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
    this.primed = true;
    this.revealWindow();
  }

  private ensureWindow(): BrowserWindow | null {
    if (this.disposed || !this.isAuthenticated || !this.enabled) return null;
    if (Date.now() < this.crashCooldownUntil) return null;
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
      if (this.priming) {
        this.scheduleIdleDestroy(delayMs);
        return;
      }
      this.overlayWindow = null;
      this.resetContentReady();
      try {
        win.destroy();
      } catch {}
    }, delayMs);
  }

  private markContentReady() {
    if (this.readyFallbackTimer) {
      clearTimeout(this.readyFallbackTimer);
      this.readyFallbackTimer = null;
    }
    if (this.contentReady) return;
    this.contentReady = true;
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    for (const resolve of waiters) resolve();
    this.reveal();
    const win = this.overlayWindow;
    if (win && !win.isDestroyed()) this.primeSurface(win);
  }

  private resetContentReady() {
    this.contentReady = false;
    this.primed = false;
    this.priming = false;
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    for (const resolve of waiters) resolve();
  }

  private waitForContent(timeoutMs: number): Promise<void> {
    if (this.contentReady) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      this.readyWaiters.push(done);
    });
  }

  private clearLifecycleTimers() {
    for (const timer of [
      this.warmTimer,
      this.readyFallbackTimer,
      this.revealFallbackTimer,
      this.idleTimer,
    ]) {
      if (timer) clearTimeout(timer);
    }
    this.warmTimer = null;
    this.idleTimer = null;
    this.readyFallbackTimer = null;
    this.revealFallbackTimer = null;
  }

  private handleRendererGone(win: BrowserWindow, reason: string) {
    if (this.overlayWindow !== win) return;
    console.warn(`[overlay] renderer gone (${reason}), rebuilding the overlay`);
    this.overlayWindow = null;
    this.resetContentReady();
    try {
      win.destroy();
    } catch {}
    const now = Date.now();
    this.crashTimes = this.crashTimes.filter((t) => now - t < CRASH_WINDOW_MS);
    this.crashTimes.push(now);
    if (this.crashTimes.length > MAX_CRASHES_PER_WINDOW) {
      console.error(
        "[overlay] renderer keeps crashing, not rebuilding it for now",
      );
      this.crashTimes = [];
      this.crashCooldownUntil = now + CRASH_WINDOW_MS;
      this.pendingShow = false;
      this.clearLifecycleTimers();
      return;
    }
    // rebuilt on demand: the next show or minimize intent creates a fresh one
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
    this.stopPointerDrag();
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

  private applyAlwaysOnTop() {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return;

    if (this.compositor) {
      if (this.overlayWindow.isVisible()) void this.placeWithCompositor();
      return;
    }

    if (!this.alwaysOnTop) {
      try {
        this.overlayWindow.setAlwaysOnTop(false, "normal");
      } catch {
        try {
          this.overlayWindow.setAlwaysOnTop(false);
        } catch {}
      }
      return;
    }

    try {
      this.overlayWindow.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
      });
    } catch {}

    const elevate = () => {
      if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return;
      try {
        this.overlayWindow.setAlwaysOnTop(true, "screen-saver", 1);
      } catch {
        try {
          this.overlayWindow.setAlwaysOnTop(true, "floating");
        } catch {
          this.overlayWindow.setAlwaysOnTop(true);
        }
      }
      if (!this.wantVisible) return;
      try {
        this.overlayWindow.moveTop();
      } catch {}
    };

    elevate();
    // Re-assert after OS focus transition to guarantee priority over fullscreen windows
    setTimeout(elevate, 100);
  }

  public setAuthenticated(authenticated: boolean) {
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
    // a fresh page starts without its lyrics tray and asks for it again
    this.lyricsTrayOpen = false;
    const bounds = this.getWindowBounds();

    this.overlayWindow = new BrowserWindow({
      title: OVERLAY_TITLE,
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      frame: false,
      transparent: true,
      backgroundColor: "#00000000",
      show: false,
      alwaysOnTop: this.alwaysOnTop,
      focusable: !this.clickThrough,
      resizable: false,
      skipTaskbar: true,
      hasShadow: false,
      webPreferences: {
        preload: this.preloadPath,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        devTools: !app.isPackaged,
        backgroundThrottling: false,
      },
    });

    const win = this.overlayWindow;
    if (this.clickThrough) {
      this.applyClickThrough();
    }
    confineToApp(win.webContents);
    this.resetContentReady();
    win.webContents.on("render-process-gone", (_event, details) =>
      this.handleRendererGone(win, details.reason),
    );
    win.webContents.on("did-finish-load", () => {
      if (this.overlayWindow !== win || this.contentReady) return;
      if (this.readyFallbackTimer) clearTimeout(this.readyFallbackTimer);
      this.readyFallbackTimer = setTimeout(() => {
        this.readyFallbackTimer = null;
        if (this.overlayWindow === win) this.markContentReady();
      }, READY_FALLBACK_MS);
    });

    if (process.env.VITE_DEV_SERVER_URL) {
      void win.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/overlay`);
    } else {
      void win.loadFile(path.join(this.rendererDist, "index.html"), {
        hash: "/overlay",
      });
    }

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
      this.resetContentReady();
    });
  }

  private registerIpcHandlers() {
    onTrusted("overlay:set-authenticated", (_event, authenticated: boolean) => {
      this.setAuthenticated(authenticated);
    });

    onTrusted("overlay:ready", (event) => {
      if (
        this.overlayWindow &&
        !this.overlayWindow.isDestroyed() &&
        event.sender === this.overlayWindow.webContents
      ) {
        this.markContentReady();
      }
    });

    onTrusted("overlay:update-state", (_event, state: OverlayStatePayload) => {
      if (!this.isAuthenticated || !state || typeof state !== "object") return;
      this.latestState = state;
      if (this.hasNothingToShow()) {
        if (this.pendingShow || this.isOnScreen()) this.closeOverlay();
        return;
      }

      if (this.isOnScreen()) {
        this.overlayWindow!.webContents.send("overlay:state", state);
      }
    });

    onTrusted("overlay:send-action", (event, action: OverlayAction) => {
      if (!action || typeof action.type !== "string") return;
      if (
        action.type === "dragStart" ||
        action.type === "dragEnd" ||
        action.type === "lyricsTray"
      ) {
        // only the overlay page moves or resizes the overlay window
        if (
          !this.overlayWindow ||
          this.overlayWindow.isDestroyed() ||
          event.sender !== this.overlayWindow.webContents
        )
          return;
        if (action.type === "dragStart") this.startPointerDrag();
        else if (action.type === "dragEnd") this.stopPointerDrag();
        else this.setLyricsTray(Boolean(action.payload?.open));
        return;
      }
      if (action.type === "closeOverlay") {
        this.closeOverlay();
        return;
      }
      if (action.type === "focusMainWindow") {
        this.focusMainWindow();
        return;
      }
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send("overlay:action", action);
      }
    });

    // with whether the window is on screen: a reveal that did not wait for the page (a slow
    // first load under the minimize transition) sends overlay:visibility before the page
    // listens, and without this the page would think it is hidden and never tick
    handleTrusted("overlay:get-initial-state", () => {
      if (!this.isAuthenticated || !this.latestState) return null;
      return { ...this.latestState, visible: this.isOnScreen() };
    });

    handleTrusted("overlay:toggle", () => {
      if (!this.isAuthenticated) return false;
      return this.toggleOverlay();
    });

    handleTrusted("overlay:is-open", () => {
      return Boolean(
        this.overlayWindow &&
        !this.overlayWindow.isDestroyed() &&
        this.overlayWindow.isVisible(),
      );
    });

    onTrusted("overlay:close", () => {
      this.closeOverlay();
    });

    onTrusted("overlay:pause-shortcuts", (_event, paused: boolean) => {
      this.pauseShortcuts(Boolean(paused));
    });

    handleTrusted("shortcuts:get-status", () => this.getShortcutStatus());

    handleTrusted("overlay:get-settings", () => this.getSettings());

    onTrusted(
      "overlay:update-settings",
      (_event, settings: Partial<OverlaySettings>) => {
        if (!settings || typeof settings !== "object") return;

        if (typeof settings.enabled === "boolean") {
          this.enabled = settings.enabled;
          if (!this.enabled) {
            this.closeOverlay();
            this.unregisterShortcut();
          } else {
            this.registerShortcut();
          }
        }

        let shouldAnimate = false;
        if (
          settings.position === "top-left" ||
          settings.position === "top-center" ||
          settings.position === "top-right"
        ) {
          const changed = this.position !== settings.position;
          this.position = settings.position;
          if (changed) this.customPosition = null;
          if (
            changed &&
            this.overlayWindow &&
            !this.overlayWindow.isDestroyed() &&
            this.overlayWindow.isVisible()
          ) {
            shouldAnimate = true;
          }
        }

        if (typeof settings.shortcut === "string" && settings.shortcut.trim()) {
          const nextShortcut = settings.shortcut.trim();
          if (nextShortcut !== this.shortcut) {
            this.setShortcutStatus("toggleOverlay", null);
            this.shortcut = nextShortcut;
            if (this.enabled) {
              this.registerShortcut();
            }
          }
        }

        if (
          typeof settings.likeShortcut === "string" &&
          settings.likeShortcut.trim()
        ) {
          const nextLikeShortcut = settings.likeShortcut.trim();
          if (nextLikeShortcut !== this.likeShortcut) {
            this.setShortcutStatus("quickLikeSong", null);
            this.likeShortcut = nextLikeShortcut;
            this.registerLikeShortcut();
          }
        }

        if (
          settings.mediaShortcuts &&
          typeof settings.mediaShortcuts === "object"
        ) {
          const nextMedia = sanitizeMediaBindings(
            settings.mediaShortcuts,
            normalizeShortcut,
          );
          if (!this.mediaShortcuts.matches(nextMedia)) {
            const current = this.mediaShortcuts.getBindings();
            for (const action of MEDIA_SHORTCUT_ACTIONS) {
              if ((current[action] ?? "") !== (nextMedia[action] ?? "")) {
                this.setShortcutStatus(action, null);
              }
            }
            this.mediaShortcuts.setBindings(nextMedia);
            this.registerMediaShortcuts();
          }
        }

        if (typeof settings.volumeHoldRepeats === "boolean") {
          this.volumeHoldRepeats = settings.volumeHoldRepeats;
        }

        if (typeof settings.autoShowOnMinimize === "boolean") {
          this.autoShowOnMinimize = settings.autoShowOnMinimize;
          if (!this.isOnScreen()) this.scheduleIdleDestroy();
        }
        if (typeof settings.autoShowOnBlur === "boolean") {
          this.autoShowOnBlur = settings.autoShowOnBlur;
          if (!this.autoShowOnBlur) this.cancelBlurShow();
        }
        if (typeof settings.rememberPosition === "boolean") {
          this.rememberPosition = settings.rememberPosition;
          if (!this.rememberPosition) this.customPosition = null;
        }

        if (typeof settings.alwaysOnTop === "boolean") {
          this.alwaysOnTop = settings.alwaysOnTop;
          this.applyAlwaysOnTop();
        }

        if (typeof settings.clickThrough === "boolean") {
          const changed = this.clickThrough !== settings.clickThrough;
          this.clickThrough = settings.clickThrough;
          this.applyClickThrough();
          if (changed) {
            this.broadcastOverlaySettings({ clickThrough: this.clickThrough });
          }
        }

        if (this.compositor) {
          if (
            this.overlayWindow &&
            !this.overlayWindow.isDestroyed() &&
            this.overlayWindow.isVisible()
          ) {
            void this.placeWithCompositor();
          }
        } else if (shouldAnimate) {
          const targetBounds = this.getWindowBounds();
          this.animateWindowBounds(targetBounds);
        } else if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
          const bounds = this.getWindowBounds();
          this.overlayWindow.setBounds(bounds);
        }

        this.savePersistedSettings();
      },
    );
  }
}
