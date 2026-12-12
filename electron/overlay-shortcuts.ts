import { globalShortcut } from "electron";
import type { OverlayAction } from "../src/shared/contracts/overlay";
import type { CompositorBridge } from "./compositor/index.js";
import { normalizeShortcut } from "./overlay-shortcut.js";
import {
  MEDIA_SHORTCUT_ACTIONS,
  MediaShortcuts,
  REPEATABLE_MEDIA_ACTIONS,
  createHeldKeyFilter,
  mediaActionFromCompositor,
  sanitizeMediaBindings,
  type MediaShortcutAction,
  type ShortcutRegistrationState,
} from "./mediaShortcuts.js";
import { logger } from "./logger.js";
import { bestEffort } from "./best-effort.js";

const TOGGLE_ACTION = "toggle-overlay";
const LIKE_ACTION = "like-track";
const SEEK_STEP_MS = 5_000;

export interface OverlayCommand {
  type: string;
  payload?: Record<string, unknown>;
}

export type GlobalShortcutStatus = Partial<
  Record<
    MediaShortcutAction | "toggleOverlay" | "quickLikeSong",
    ShortcutRegistrationState
  >
>;

const MEDIA_OVERLAY_ACTIONS: Record<
  Exclude<MediaShortcutAction, "showMainWindow">,
  OverlayCommand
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

export interface OverlayShortcutHost {
  compositor: () => CompositorBridge | null;
  isDisposed: () => boolean;
  isEnabled: () => boolean;
  isAuthenticated: () => boolean;
  toggleOverlay: () => void;
  focusMainWindow: () => void;
  sendToMain: (action: OverlayCommand) => void;
  publishStatus: (status: GlobalShortcutStatus) => void;
}

export class OverlayShortcuts {
  toggle = "Alt+Shift+O";
  like = "Alt+Shift+L";
  volumeHoldRepeats = true;

  private paused = false;
  private registeredToggle: string | null = null;
  private registeredLike: string | null = null;
  private currentStatus: GlobalShortcutStatus = {};
  private readonly media: MediaShortcuts;
  private readonly heldKeys = createHeldKeyFilter((action) =>
    this.dispatchMedia(action as MediaShortcutAction),
  );

  constructor(private readonly host: OverlayShortcutHost) {
    this.media = new MediaShortcuts(
      () => this.host.compositor(),
      (action) => this.handleMedia(action),
      (action, state) => this.setStatus(action, state),
    );
  }

  handleCompositorAction(action: string) {
    if (action === TOGGLE_ACTION) {
      if (this.host.isAuthenticated() && this.host.isEnabled())
        this.host.toggleOverlay();
      return;
    }
    if (action === LIKE_ACTION) {
      this.triggerLike();
      return;
    }
    const media = mediaActionFromCompositor(action);
    if (media) this.handleMedia(media);
  }

  private handleMedia(action: MediaShortcutAction) {
    if (!this.host.isAuthenticated()) return;
    if (!this.volumeHoldRepeats && REPEATABLE_MEDIA_ACTIONS.includes(action)) {
      this.heldKeys(action, Date.now());
      return;
    }
    this.dispatchMedia(action);
  }

  private dispatchMedia(action: MediaShortcutAction) {
    if (!this.host.isAuthenticated()) return;
    if (action === "showMainWindow") {
      this.host.focusMainWindow();
      return;
    }
    this.host.sendToMain(MEDIA_OVERLAY_ACTIONS[action]);
  }

  private triggerLike() {
    if (!this.host.isAuthenticated()) return;
    this.host.sendToMain({
      type: "like",
      payload: { fromGlobalShortcut: true },
    } satisfies OverlayAction);
  }

  status(): GlobalShortcutStatus {
    return { ...this.currentStatus };
  }

  private setStatus(
    key: keyof GlobalShortcutStatus,
    state: ShortcutRegistrationState | null,
  ) {
    if ((this.currentStatus[key] ?? null) === state) return;
    const next = { ...this.currentStatus };
    if (state) next[key] = state;
    else delete next[key];
    this.currentStatus = next;
    this.host.publishStatus(next);
  }

  pause(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.unregisterAll();
    } else {
      if (this.host.isEnabled()) {
        this.registerToggle();
      } else {
        this.registerLike();
      }
      this.registerMedia();
    }
  }

  unregisterAll() {
    this.unregisterToggle();
    this.unregisterLike();
    this.media.unregister();
  }

  registerMedia() {
    if (this.host.isDisposed() || this.paused) return;
    this.media.register();
  }

  mediaBindings() {
    return this.media.getBindings();
  }

  loadMediaBindings(bindings: Parameters<MediaShortcuts["setBindings"]>[0]) {
    this.media.setBindings(bindings);
  }

  updateMediaBindings(raw: Parameters<typeof sanitizeMediaBindings>[0]) {
    const nextMedia = sanitizeMediaBindings(raw, normalizeShortcut);
    if (this.media.matches(nextMedia)) return;
    const current = this.media.getBindings();
    for (const action of MEDIA_SHORTCUT_ACTIONS) {
      if ((current[action] ?? "") !== (nextMedia[action] ?? "")) {
        this.setStatus(action, null);
      }
    }
    this.media.setBindings(nextMedia);
    this.registerMedia();
  }

  updateToggle(next: string) {
    if (next === this.toggle) return;
    this.setStatus("toggleOverlay", null);
    this.toggle = next;
    if (this.host.isEnabled()) {
      this.registerToggle();
    }
  }

  updateLike(next: string) {
    if (next === this.like) return;
    this.setStatus("quickLikeSong", null);
    this.like = next;
    this.registerLike();
  }

  registerToggle(newShortcut?: string) {
    if (this.host.isDisposed()) return;
    if (newShortcut) {
      this.toggle = normalizeShortcut(newShortcut);
    } else if (this.toggle) {
      this.toggle = normalizeShortcut(this.toggle);
    }

    this.unregisterToggle();

    if (this.paused) return;
    if (!this.host.isEnabled() || !this.toggle) {
      this.setStatus("toggleOverlay", null);
      return;
    }

    const shortcut = this.toggle;
    const compositor = this.host.compositor();
    if (compositor) {
      void compositor.bindShortcut(TOGGLE_ACTION, shortcut).then((ok) => {
        if (this.host.isDisposed() || this.toggle !== shortcut) return;
        if (ok) this.setStatus("toggleOverlay", "ok");
        else this.registerGlobalToggle();
      });
    } else {
      this.registerGlobalToggle();
    }

    this.registerLike();
  }

  private registerGlobalToggle() {
    try {
      const ok = globalShortcut.register(this.toggle, () => {
        if (!this.host.isAuthenticated() || !this.host.isEnabled()) return;
        this.host.toggleOverlay();
      });
      if (ok) {
        this.registeredToggle = this.toggle;
      } else {
        logger.warn(
          "overlay",
          "Failed to register global shortcut:",
          this.toggle,
        );
      }
      this.setStatus("toggleOverlay", ok ? "ok" : "taken");
    } catch (e) {
      logger.error("overlay", "Error registering global shortcut:", e);
      this.setStatus("toggleOverlay", "invalid");
    }
  }

  unregisterToggle() {
    const compositor = this.host.compositor();
    if (compositor) void compositor.unbindShortcut(TOGGLE_ACTION);
    const registered = this.registeredToggle;
    if (registered) {
      bestEffort(() => globalShortcut.unregister(registered));
      this.registeredToggle = null;
    }
    const configured = this.toggle;
    if (configured) {
      bestEffort(() => globalShortcut.unregister(configured));
    }
  }

  registerLike(newShortcut?: string) {
    if (this.host.isDisposed()) return;
    if (newShortcut) {
      this.like = normalizeShortcut(newShortcut);
    } else if (this.like) {
      this.like = normalizeShortcut(this.like);
    }

    this.unregisterLike();

    if (this.paused) return;
    if (!this.like) {
      this.setStatus("quickLikeSong", null);
      return;
    }

    const compositor = this.host.compositor();
    if (compositor) {
      const likeShortcut = this.like;
      void compositor.bindShortcut(LIKE_ACTION, likeShortcut).then((ok) => {
        if (this.host.isDisposed() || this.like !== likeShortcut) return;
        if (ok) this.setStatus("quickLikeSong", "ok");
        else this.registerGlobalLike();
      });
      return;
    }

    this.registerGlobalLike();
  }

  private registerGlobalLike() {
    if (!this.like) return;
    try {
      const ok = globalShortcut.register(this.like, () => this.triggerLike());
      if (ok) {
        this.registeredLike = this.like;
      } else {
        logger.warn(
          "overlay",
          "Failed to register global like shortcut:",
          this.like,
        );
      }
      this.setStatus("quickLikeSong", ok ? "ok" : "taken");
    } catch (e) {
      logger.error("overlay", "Error registering global like shortcut:", e);
      this.setStatus("quickLikeSong", "invalid");
    }
  }

  unregisterLike() {
    const compositor = this.host.compositor();
    if (compositor) void compositor.unbindShortcut(LIKE_ACTION);
    const registered = this.registeredLike;
    if (registered) {
      bestEffort(() => globalShortcut.unregister(registered));
      this.registeredLike = null;
    }
    const configured = this.like;
    if (configured) {
      bestEffort(() => globalShortcut.unregister(configured));
    }
  }
}
