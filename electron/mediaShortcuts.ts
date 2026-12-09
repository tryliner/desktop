import { globalShortcut } from "electron";
import type { CompositorBridge } from "./compositor/index.js";
import { logger } from "./logger.js";
import { bestEffort } from "./best-effort.js";

export const MEDIA_SHORTCUT_ACTIONS = [
  "playPause",
  "nextTrack",
  "prevTrack",
  "seekForward",
  "seekBackward",
  "volumeUp",
  "volumeDown",
  "toggleMute",
  "showMainWindow",
] as const;

export type MediaShortcutAction = (typeof MEDIA_SHORTCUT_ACTIONS)[number];
export type MediaShortcutBindings = Partial<
  Record<MediaShortcutAction, string>
>;
export type ShortcutRegistrationState = "ok" | "taken" | "invalid";
export type ShortcutStatusListener = (
  action: MediaShortcutAction,
  state: ShortcutRegistrationState | null,
) => void;

export const REPEATABLE_MEDIA_ACTIONS: readonly MediaShortcutAction[] = [
  "volumeUp",
  "volumeDown",
];
export const AUTO_REPEAT_GAP_MS = 150;
export const HOLD_CONFIRM_MS = 100;
export const MAX_REPEAT_DELAY_MS = 1100;

export interface HeldKeyTimers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

const realTimers: HeldKeyTimers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as NodeJS.Timeout),
};

export function createHeldKeyFilter(
  fire: (key: string) => void,
  timers: HeldKeyTimers = realTimers,
) {
  const lastSeen = new Map<string, number>();
  const pending = new Map<string, unknown>();
  const settle = (key: string) => {
    const handle = pending.get(key);
    if (handle === undefined) return false;
    timers.clear(handle);
    pending.delete(key);
    return true;
  };
  return (key: string, now: number): void => {
    const previous = lastSeen.get(key);
    lastSeen.set(key, now);
    if (previous !== undefined && now - previous < AUTO_REPEAT_GAP_MS) {
      settle(key);
      return;
    }
    if (settle(key)) fire(key);
    if (previous === undefined || now - previous >= MAX_REPEAT_DELAY_MS) {
      fire(key);
      return;
    }
    pending.set(
      key,
      timers.set(() => {
        pending.delete(key);
        fire(key);
      }, HOLD_CONFIRM_MS),
    );
  };
}

const COMPOSITOR_PREFIX = "media-";

function isMediaAction(value: string): value is MediaShortcutAction {
  return (MEDIA_SHORTCUT_ACTIONS as readonly string[]).includes(value);
}

export function sanitizeMediaBindings(
  value: unknown,
  normalize: (raw: string) => string,
): MediaShortcutBindings {
  const bindings: MediaShortcutBindings = {};
  if (!value || typeof value !== "object") return bindings;
  for (const action of MEDIA_SHORTCUT_ACTIONS) {
    const raw = (value as Record<string, unknown>)[action];
    if (typeof raw !== "string") continue;
    const accelerator = normalize(raw.trim());
    if (accelerator) bindings[action] = accelerator;
  }
  return bindings;
}

export function mediaActionFromCompositor(
  id: string,
): MediaShortcutAction | null {
  if (!id.startsWith(COMPOSITOR_PREFIX)) return null;
  const action = id.slice(COMPOSITOR_PREFIX.length);
  return isMediaAction(action) ? action : null;
}

export class MediaShortcuts {
  private bindings: MediaShortcutBindings = {};
  private readonly registered = new Map<MediaShortcutAction, string>();
  private generation = 0;

  constructor(
    private readonly compositor: () => CompositorBridge | null,
    private readonly onAction: (action: MediaShortcutAction) => void,
    private readonly onStatus: ShortcutStatusListener = () => {},
  ) {}

  getBindings(): MediaShortcutBindings {
    return { ...this.bindings };
  }

  matches(next: MediaShortcutBindings): boolean {
    return MEDIA_SHORTCUT_ACTIONS.every(
      (action) => (this.bindings[action] ?? "") === (next[action] ?? ""),
    );
  }

  setBindings(next: MediaShortcutBindings) {
    this.bindings = { ...next };
  }

  register() {
    this.unregister();
    const generation = this.generation;
    const compositor = this.compositor();
    for (const action of MEDIA_SHORTCUT_ACTIONS) {
      const accelerator = this.bindings[action];
      if (!accelerator) {
        this.onStatus(action, null);
        continue;
      }
      if (!compositor) {
        this.registerGlobal(action, accelerator);
        continue;
      }
      void compositor
        .bindShortcut(`${COMPOSITOR_PREFIX}${action}`, accelerator)
        .then((ok) => {
          if (generation !== this.generation) return;
          if (ok) this.onStatus(action, "ok");
          else this.registerGlobal(action, accelerator);
        });
    }
  }

  unregister() {
    this.generation += 1;
    const compositor = this.compositor();
    if (compositor) {
      for (const action of MEDIA_SHORTCUT_ACTIONS) {
        void compositor.unbindShortcut(`${COMPOSITOR_PREFIX}${action}`);
      }
    }
    for (const accelerator of this.registered.values()) {
      bestEffort(() => globalShortcut.unregister(accelerator));
    }
    this.registered.clear();
  }

  private registerGlobal(action: MediaShortcutAction, accelerator: string) {
    try {
      const ok = globalShortcut.register(accelerator, () =>
        this.onAction(action),
      );
      if (ok) this.registered.set(action, accelerator);
      else
        logger.warn(
          "shortcuts",
          "Failed to register global shortcut:",
          action,
          accelerator,
        );
      this.onStatus(action, ok ? "ok" : "taken");
    } catch (e) {
      logger.error("shortcuts", "Error registering global shortcut:", e);
      this.onStatus(action, "invalid");
    }
  }
}
