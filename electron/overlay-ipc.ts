import type { BrowserWindow } from "electron";
import type {
  OverlayAction,
  OverlayStatePayload,
} from "../src/shared/contracts/overlay";
import { handleTrusted, onTrusted } from "./ipc-guard.js";
import type { OverlayPosition, OverlaySettings } from "./overlay-settings.js";
import type { OverlayPlacement } from "./overlay-placement.js";
import type { OverlayShortcuts } from "./overlay-shortcuts.js";

export interface OverlayIpcHost {
  shortcuts: OverlayShortcuts;
  placement: OverlayPlacement;
  window: () => BrowserWindow | null;
  isAuthenticated: () => boolean;
  isOnScreen: () => boolean;
  latestState: () => OverlayStatePayload | null;
  setAuthenticated: (authenticated: boolean) => void;
  markContentReady: () => void;
  receiveState: (state: OverlayStatePayload) => void;
  toggleOverlay: () => boolean;
  closeOverlay: () => void;
  focusMainWindow: () => void;
  sendToMain: (action: OverlayAction) => void;
  setEnabled: (enabled: boolean) => void;
  setAutoShowOnMinimize: (enabled: boolean) => void;
  setAutoShowOnBlur: (enabled: boolean) => void;
  persist: () => void;
}

function updateSettings(
  host: OverlayIpcHost,
  settings: Partial<OverlaySettings>,
) {
  const { shortcuts, placement } = host;

  if (typeof settings.enabled === "boolean") {
    host.setEnabled(settings.enabled);
  }

  let shouldAnimate = false;
  if (isOverlayPosition(settings.position)) {
    shouldAnimate = placement.setPosition(settings.position);
  }

  if (typeof settings.shortcut === "string" && settings.shortcut.trim()) {
    shortcuts.updateToggle(settings.shortcut.trim());
  }

  if (
    typeof settings.likeShortcut === "string" &&
    settings.likeShortcut.trim()
  ) {
    shortcuts.updateLike(settings.likeShortcut.trim());
  }

  if (settings.mediaShortcuts && typeof settings.mediaShortcuts === "object") {
    shortcuts.updateMediaBindings(settings.mediaShortcuts);
  }

  if (typeof settings.volumeHoldRepeats === "boolean") {
    shortcuts.volumeHoldRepeats = settings.volumeHoldRepeats;
  }

  if (typeof settings.autoShowOnMinimize === "boolean") {
    host.setAutoShowOnMinimize(settings.autoShowOnMinimize);
  }
  if (typeof settings.autoShowOnBlur === "boolean") {
    host.setAutoShowOnBlur(settings.autoShowOnBlur);
  }
  if (typeof settings.rememberPosition === "boolean") {
    placement.setRememberPosition(settings.rememberPosition);
  }

  if (typeof settings.alwaysOnTop === "boolean") {
    placement.alwaysOnTop = settings.alwaysOnTop;
    placement.applyAlwaysOnTop();
  }

  placement.relayout(shouldAnimate);
  host.persist();
}

function isOverlayPosition(value: unknown): value is OverlayPosition {
  return (
    value === "top-left" || value === "top-center" || value === "top-right"
  );
}

export function registerOverlayIpc(host: OverlayIpcHost) {
  onTrusted("overlay:set-authenticated", (_event, authenticated: boolean) => {
    host.setAuthenticated(authenticated);
  });

  onTrusted("overlay:ready", (event) => {
    const win = host.window();
    if (win && event.sender === win.webContents) {
      host.markContentReady();
    }
  });

  onTrusted("overlay:update-state", (_event, state: OverlayStatePayload) => {
    if (!host.isAuthenticated() || !state || typeof state !== "object") return;
    host.receiveState(state);
  });

  onTrusted("overlay:send-action", (event, action: OverlayAction) => {
    if (!action || typeof action.type !== "string") return;
    if (
      action.type === "dragStart" ||
      action.type === "dragEnd" ||
      action.type === "lyricsTray"
    ) {
      const win = host.window();
      if (!win || event.sender !== win.webContents) return;
      if (action.type === "dragStart") host.placement.startPointerDrag();
      else if (action.type === "dragEnd") host.placement.stopPointerDrag();
      else host.placement.setLyricsTray(Boolean(action.payload?.open));
      return;
    }
    if (action.type === "closeOverlay") {
      host.closeOverlay();
      return;
    }
    if (action.type === "focusMainWindow") {
      host.focusMainWindow();
      return;
    }
    host.sendToMain(action);
  });

  handleTrusted("overlay:get-initial-state", () => {
    const state = host.latestState();
    if (!host.isAuthenticated() || !state) return null;
    return { ...state, visible: host.isOnScreen() };
  });

  handleTrusted("overlay:toggle", () => {
    if (!host.isAuthenticated()) return false;
    return host.toggleOverlay();
  });

  handleTrusted("overlay:is-open", () => {
    return Boolean(host.window()?.isVisible());
  });

  onTrusted("overlay:close", () => {
    host.closeOverlay();
  });

  onTrusted("overlay:pause-shortcuts", (_event, paused: boolean) => {
    host.shortcuts.pause(Boolean(paused));
  });

  handleTrusted("shortcuts:get-status", () => host.shortcuts.status());

  onTrusted(
    "overlay:update-settings",
    (_event, settings: Partial<OverlaySettings>) => {
      if (!settings || typeof settings !== "object") return;
      updateSettings(host, settings);
    },
  );
}
