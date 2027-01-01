import { screen, type BrowserWindow } from "electron";
import type { OverlayPosition } from "./overlay-settings.js";
import type { CompositorBridge } from "./compositor/index.js";
import { bestEffort } from "./best-effort.js";
import { OVERLAY_TITLE } from "./overlay-window.js";

const OVERLAY_MARGIN = 20;
const OVERLAY_HEIGHT = 56;
const LYRICS_TRAY_HEIGHT = 30;
const COMPOSITOR_SETTLE_MS = 300;
const POINTER_DRAG_INTERVAL_MS = 8;

export interface OverlayPlacementHost {
  window: () => BrowserWindow | null;
  mainWindow: () => BrowserWindow | null;
  compositor: () => CompositorBridge | null;
  wantsVisible: () => boolean;
  persist: () => void;
}

export class OverlayPlacement {
  position: OverlayPosition = "top-center";
  alwaysOnTop = true;
  rememberPosition = false;
  customPosition: { x: number; y: number } | null = null;

  private moveAnimationTimer: NodeJS.Timeout | null = null;
  private pointerDragTimer: NodeJS.Timeout | null = null;
  private lyricsTrayOpen = false;
  private currentAnimatedX: number | null = null;

  constructor(private readonly host: OverlayPlacementHost) {}

  bounds(width = 320, height?: number) {
    const overlay = this.host.window();
    const main = this.host.mainWindow();
    let targetDisplay = screen.getPrimaryDisplay();
    try {
      if (overlay && !overlay.isDestroyed()) {
        targetDisplay = screen.getDisplayMatching(overlay.getBounds());
      } else if (main && !main.isDestroyed()) {
        targetDisplay = screen.getDisplayMatching(main.getBounds());
      }
    } catch {
      targetDisplay = screen.getPrimaryDisplay();
    }

    const finalHeight = height ?? this.targetHeight();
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

  setPosition(next: OverlayPosition): boolean {
    const changed = this.position !== next;
    this.position = next;
    if (changed) this.customPosition = null;
    const win = this.host.window();
    return Boolean(changed && win && !win.isDestroyed() && win.isVisible());
  }

  setRememberPosition(remember: boolean) {
    this.rememberPosition = remember;
    if (!this.rememberPosition) this.customPosition = null;
  }

  relayout(animate: boolean) {
    const win = this.host.window();
    if (this.host.compositor()) {
      if (win && !win.isDestroyed() && win.isVisible()) {
        void this.placeWithCompositor();
      }
    } else if (animate) {
      this.animateTo(this.bounds());
    } else if (win && !win.isDestroyed()) {
      win.setBounds(this.bounds());
    }
  }

  present() {
    const win = this.host.window();
    if (!win || win.isDestroyed()) return;
    const compositor = this.host.compositor();
    if (!compositor) {
      win.showInactive();
      this.applyAlwaysOnTop();
      return;
    }
    void compositor.captureFocus().finally(() => {
      if (win.isDestroyed()) return;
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

  applyAlwaysOnTop() {
    const win = this.host.window();
    if (!win || win.isDestroyed()) return;

    if (this.host.compositor()) {
      if (win.isVisible()) void this.placeWithCompositor();
      return;
    }

    if (!this.alwaysOnTop) {
      try {
        win.setAlwaysOnTop(false, "normal");
      } catch {
        bestEffort(() => this.host.window()?.setAlwaysOnTop(false));
      }
      return;
    }

    bestEffort(() => {
      this.host.window()?.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
      });
    });

    const elevate = () => {
      const current = this.host.window();
      if (!current || current.isDestroyed()) return;
      try {
        current.setAlwaysOnTop(true, "screen-saver", 1);
      } catch {
        try {
          current.setAlwaysOnTop(true, "floating");
        } catch {
          current.setAlwaysOnTop(true);
        }
      }
      if (!this.host.wantsVisible()) return;
      bestEffort(() => this.host.window()?.moveTop());
    };

    elevate();
    setTimeout(elevate, 100);
  }

  resetLyricsTray() {
    this.lyricsTrayOpen = false;
  }

  setLyricsTray(open: boolean) {
    if (this.lyricsTrayOpen === open) return;
    this.lyricsTrayOpen = open;
    const win = this.host.window();
    if (!win || win.isDestroyed()) return;
    if (this.host.compositor()) {
      if (win.isVisible()) void this.placeWithCompositor();
      return;
    }
    const bounds = win.getBounds();
    const height = this.targetHeight();
    if (bounds.height !== height) win.setBounds({ ...bounds, height });
  }

  startPointerDrag() {
    const win = this.host.window();
    if (!win || win.isDestroyed() || this.host.compositor()) return;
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
      win.setBounds({
        x,
        y,
        width: start.width,
        height: this.targetHeight(),
      });
    }, POINTER_DRAG_INTERVAL_MS);
  }

  stopPointerDrag() {
    if (!this.pointerDragTimer) return;
    clearInterval(this.pointerDragTimer);
    this.pointerDragTimer = null;
    this.rememberDraggedPosition();
  }

  stopMoveAnimation() {
    if (this.moveAnimationTimer) {
      clearInterval(this.moveAnimationTimer);
      this.moveAnimationTimer = null;
    }
  }

  private targetHeight(): number {
    return OVERLAY_HEIGHT + (this.lyricsTrayOpen ? LYRICS_TRAY_HEIGHT : 0);
  }

  private placeWithCompositor(): Promise<boolean> {
    const compositor = this.host.compositor();
    if (!compositor) return Promise.resolve(false);
    const { width, height } = this.bounds();
    return compositor.placeOverlay({
      title: OVERLAY_TITLE,
      width,
      height,
      anchor: this.position,
      pinned: this.alwaysOnTop,
      margin: OVERLAY_MARGIN,
    });
  }

  private rememberDraggedPosition() {
    const win = this.host.window();
    if (!this.rememberPosition || !win || win.isDestroyed()) return;
    const { x, y } = win.getBounds();
    this.customPosition = { x, y };
    this.host.persist();
  }

  private animateTo(
    targetBounds: { x: number; y: number; width: number; height: number },
    durationMs = 140,
  ) {
    const win = this.host.window();
    if (!win || win.isDestroyed()) return;

    this.stopMoveAnimation();

    const startX = this.currentAnimatedX ?? win.getBounds().x;

    if (startX === targetBounds.x) {
      this.currentAnimatedX = null;
      return;
    }

    const startTime = performance.now();
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    const interval = 8;

    this.moveAnimationTimer = setInterval(() => {
      const current = this.host.window();
      if (!current || current.isDestroyed()) {
        this.stopMoveAnimation();
        this.currentAnimatedX = null;
        return;
      }

      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = easeOutCubic(progress);

      const currentX = Math.round(startX + (targetBounds.x - startX) * eased);
      this.currentAnimatedX = currentX;

      current.setBounds({
        x: currentX,
        y: targetBounds.y,
        width: targetBounds.width,
        height: targetBounds.height,
      });

      if (progress >= 1) {
        this.stopMoveAnimation();
        this.currentAnimatedX = null;
        current.setBounds(targetBounds);
      }
    }, interval);
  }
}
