import fs from "node:fs";
import path from "node:path";

export interface TraySettings {
  minimizeToTray: boolean;
  closeToTray: boolean;
}

export const DEFAULT_TRAY_SETTINGS: TraySettings = {
  minimizeToTray: false,
  closeToTray: false,
};

export interface TrayPlaybackState {
  status: string;
  track?: {
    title?: string;
    artist?: string;
  } | null;
}

export type TrayPlaybackAction = "togglePlay" | "next" | "prev";

export interface TrayMenuItemLike {
  label?: string;
  enabled?: boolean;
  type?: "normal" | "separator";
  click?: () => void;
}

export interface TrayInstanceLike {
  setToolTip(toolTip: string): void;
  setContextMenu(menu: unknown): void;
  on(event: string, listener: () => void): void;
  destroy(): void;
  isDestroyed?: () => boolean;
}

export interface MainWindowLike {
  isDestroyed(): boolean;
  isVisible(): boolean;
  isMinimized(): boolean;
  isMaximized(): boolean;
  isFullScreen(): boolean;
  show(): void;
  hide(): void;
  focus(): void;
  restore(): void;
  maximize(): void;
  moveTop?(): void;
  setSkipTaskbar(skip: boolean): void;
}

export interface TrayManagerDeps {
  settingsPath: string;
  platform: NodeJS.Platform;
  createTray: () => TrayInstanceLike | null;
  buildMenu: (template: TrayMenuItemLike[]) => unknown;
  getMainWindow: () => MainWindowLike | null;
  onPlaybackAction: (action: TrayPlaybackAction) => void;
  onQuit: () => void;
  onWindowRestored?: () => void;
  onWindowHidden?: () => void;
  onBeforeHideFromTrayMenu?: (performHide: () => void) => void;
}

function sanitizeSettings(raw: unknown): TraySettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_TRAY_SETTINGS };
  const record = raw as Record<string, unknown>;
  return {
    minimizeToTray: record.minimizeToTray === true,
    closeToTray: record.closeToTray === true,
  };
}

export function createTraySettingsStore(filePath: string) {
  let cached: TraySettings | null = null;

  const read = (): TraySettings => {
    if (cached) return { ...cached };
    try {
      const text = fs.readFileSync(filePath, "utf8");
      cached = sanitizeSettings(JSON.parse(text));
    } catch {
      cached = { ...DEFAULT_TRAY_SETTINGS };
    }
    return { ...cached };
  };

  const write = (patch: Partial<TraySettings>): TraySettings => {
    const next = sanitizeSettings({ ...read(), ...patch });
    cached = next;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      const tmp = `${filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
      fs.renameSync(tmp, filePath);
    } catch {
      // keep in-memory setting even if disk is momentarily unavailable
    }
    return { ...next };
  };

  return { get: read, set: write };
}

function formatNowPlaying(state: TrayPlaybackState): string | null {
  const title = state.track?.title?.trim();
  if (!title) return null;
  const artist = state.track?.artist?.trim();
  const base = artist ? `${title} — ${artist}` : title;
  return base.length > 64 ? `${base.slice(0, 61)}…` : base;
}

export class TrayManager {
  private readonly store: ReturnType<typeof createTraySettingsStore>;
  private settings: TraySettings;
  private tray: TrayInstanceLike | null = null;
  private hiddenToTray = false;
  private wasMaximizedBeforeHide = false;
  private transitionLock = false;
  private playback: TrayPlaybackState = { status: "idle", track: null };
  private disposed = false;

  constructor(private readonly deps: TrayManagerDeps) {
    this.store = createTraySettingsStore(deps.settingsPath);
    this.settings = this.store.get();
    this.syncTrayPresence();
  }

  public getSettings(): TraySettings {
    return { ...this.settings };
  }

  public setSettings(patch: Partial<TraySettings>): TraySettings {
    this.settings = this.store.set(patch);
    this.syncTrayPresence();
    this.rebuildMenu();
    return this.getSettings();
  }

  public isHiddenToTray(): boolean {
    return this.hiddenToTray;
  }

  public hasTrayIcon(): boolean {
    return Boolean(this.tray && !this.tray.isDestroyed?.());
  }

  public shouldHideOnMinimize(): boolean {
    return !this.disposed && this.settings.minimizeToTray;
  }

  public shouldHideOnClose(): boolean {
    return !this.disposed && this.settings.closeToTray;
  }

  public updatePlaybackState(state: TrayPlaybackState): void {
    this.playback = {
      status: state.status,
      track: state.track
        ? {
            title: state.track.title,
            artist: state.track.artist,
          }
        : null,
    };
    this.rebuildMenu();
  }

  public onMainWindowShown(): void {
    this.hiddenToTray = false;
    const win = this.deps.getMainWindow();
    if (win && !win.isDestroyed() && this.deps.platform !== "darwin") {
      try {
        win.setSkipTaskbar(false);
      } catch {}
    }
    this.syncTrayPresence();
    this.rebuildMenu();
  }

  public hideToTray(): boolean {
    if (this.disposed || this.transitionLock) return false;
    const win = this.deps.getMainWindow();
    if (!win || win.isDestroyed()) return false;

    this.transitionLock = true;
    try {
      this.wasMaximizedBeforeHide = win.isMaximized();
      this.hiddenToTray = true;
      this.ensureTray();
      if (this.deps.platform !== "darwin") {
        try {
          win.setSkipTaskbar(true);
        } catch {}
      }
      if (win.isVisible()) {
        win.hide();
      }
      this.rebuildMenu();
      this.deps.onWindowHidden?.();
      return true;
    } finally {
      this.transitionLock = false;
    }
  }

  public restoreFromTray(): boolean {
    if (this.disposed || this.transitionLock) return false;
    const win = this.deps.getMainWindow();
    if (!win || win.isDestroyed()) return false;

    this.transitionLock = true;
    try {
      const shouldReMaximize = this.hiddenToTray && this.wasMaximizedBeforeHide;
      this.hiddenToTray = false;

      if (this.deps.platform !== "darwin") {
        try {
          win.setSkipTaskbar(false);
        } catch {}
      }
      if (win.isMinimized()) {
        win.restore();
      }
      win.show();
      if (shouldReMaximize && !win.isMaximized()) {
        win.maximize();
      }
      win.moveTop?.();
      win.focus();

      this.syncTrayPresence();
      this.rebuildMenu();
      this.deps.onWindowRestored?.();
      return true;
    } finally {
      this.transitionLock = false;
    }
  }

  public toggleWindowVisibility(): void {
    const win = this.deps.getMainWindow();
    if (!win || win.isDestroyed()) return;
    if (this.hiddenToTray || !win.isVisible() || win.isMinimized()) {
      this.restoreFromTray();
    } else {
      this.hideToTray();
    }
  }

  public buildMenuTemplate(): TrayMenuItemLike[] {
    const win = this.deps.getMainWindow();
    const isWindowShown = Boolean(
      win &&
      !win.isDestroyed() &&
      !this.hiddenToTray &&
      win.isVisible() &&
      !win.isMinimized(),
    );
    const hasTrack = Boolean(this.playback.track?.title);
    const isPlaying =
      this.playback.status === "playing" || this.playback.status === "loading";
    const nowPlaying = formatNowPlaying(this.playback);

    const items: TrayMenuItemLike[] = [];
    if (nowPlaying) {
      items.push({
        label: `${isPlaying ? "▶" : "⏸"} ${nowPlaying}`,
        enabled: false,
      });
      items.push({ type: "separator" });
    }

    items.push({
      label: isWindowShown ? "Hide to Tray" : "Show Liner",
      click: () => {
        if (isWindowShown) {
          if (this.deps.onBeforeHideFromTrayMenu) {
            this.deps.onBeforeHideFromTrayMenu(() => {
              this.hideToTray();
            });
          } else {
            this.hideToTray();
          }
        } else {
          this.restoreFromTray();
        }
      },
    });

    items.push({ type: "separator" });

    items.push({
      label: isPlaying ? "Pause" : "Play",
      enabled: hasTrack,
      click: () => this.deps.onPlaybackAction("togglePlay"),
    });
    items.push({
      label: "Previous Track",
      enabled: hasTrack,
      click: () => this.deps.onPlaybackAction("prev"),
    });
    items.push({
      label: "Next Track",
      enabled: hasTrack,
      click: () => this.deps.onPlaybackAction("next"),
    });

    items.push({ type: "separator" });
    items.push({
      label: "Quit Liner",
      click: () => this.deps.onQuit(),
    });

    return items;
  }

  public dispose(): void {
    this.disposed = true;
    this.destroyTray();
  }

  private shouldShowTray(): boolean {
    if (this.disposed) return false;
    return (
      this.settings.minimizeToTray ||
      this.settings.closeToTray ||
      this.hiddenToTray
    );
  }

  private syncTrayPresence(): void {
    if (this.shouldShowTray()) {
      this.ensureTray();
    } else {
      this.destroyTray();
    }
  }

  private ensureTray(): void {
    if (this.disposed) return;
    if (this.tray && !this.tray.isDestroyed?.()) return;
    const tray = this.deps.createTray();
    if (!tray) return;
    this.tray = tray;
    tray.on("click", () => {
      this.restoreFromTray();
    });
    tray.on("double-click", () => {
      this.restoreFromTray();
    });
    this.rebuildMenu();
  }

  private destroyTray(): void {
    if (!this.tray) return;
    try {
      if (!this.tray.isDestroyed?.()) {
        this.tray.destroy();
      }
    } catch {}
    this.tray = null;
  }

  private rebuildMenu(): void {
    if (!this.tray || this.tray.isDestroyed?.()) return;
    const nowPlaying = formatNowPlaying(this.playback);
    this.tray.setToolTip(nowPlaying ? `Liner — ${nowPlaying}` : "Liner");
    this.tray.setContextMenu(this.deps.buildMenu(this.buildMenuTemplate()));
  }
}
