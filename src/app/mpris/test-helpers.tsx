import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { vi } from "vitest";
import type { LinerElectronApi } from "@/../electron/preload";
import type { MprisAction, MprisStatePayload } from "@/features/mpris";
import { usePlayerStore } from "@/features/player/store/playerStore";
import type { Track } from "@/shared/types";
import { useMprisSync } from "./useMprisSync";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function Probe() {
  useMprisSync();
  return null;
}

export function track(id: string, overrides: Partial<Track> = {}): Track {
  return {
    id,
    title: `Title ${id}`,
    artists: "Artist",
    coverUrl: `https://cdn/${id}.jpg`,
    durationMs: 200_000,
    playCount: 0,
    album: { id: "album-1", title: "Album" },
    ...overrides,
  };
}

export function resetPlayerState(): void {
  usePlayerStore.setState({
    status: "playing",
    currentTrack: track("a", {
      artists: "Artist A, Artist B",
      coverUrl: "https://cdn/a.jpg",
      durationMs: 200_000,
      album: { id: "album-1", title: "Album" },
    }),
    queue: [track("a")],
    currentIndex: 0,
    positionMs: 0,
    durationMs: 200_000,
    volume: 0.25,
    playbackRate: 1,
    shuffle: false,
    repeat: "off",
    seekRevision: 0,
    error: null,
  });
}

export interface MprisHarness {
  readonly sent: MprisStatePayload[];
  readonly actionListener: ((action: MprisAction) => void) | null;
  readonly unsubscribe: ReturnType<typeof vi.fn>;
  clearSent(): void;
  mount(options?: {
    platform?: string;
    update?: boolean;
    listen?: boolean;
  }): void;
  unmount(): void;
  tick(positionMs: number, advanceMs?: number): void;
  emit(action: unknown): void;
  cleanup(): void;
}

export function createMprisHarness(): MprisHarness {
  const container = document.createElement("div");
  document.body.appendChild(container);
  let root: Root | null = null;
  let sent: MprisStatePayload[] = [];
  let actionListener: ((action: MprisAction) => void) | null = null;
  const unsubscribe = vi.fn();

  const unmount = () => {
    if (!root) return;
    const activeRoot = root;
    root = null;
    act(() => activeRoot.unmount());
  };

  return {
    get sent() {
      return sent;
    },
    get actionListener() {
      return actionListener;
    },
    unsubscribe,
    clearSent() {
      sent = [];
    },
    mount(options = {}) {
      const { platform = "linux", update = true, listen = true } = options;
      const api: Partial<LinerElectronApi> = {
        platform,
        ...(update
          ? {
              mprisUpdateState: (state: MprisStatePayload) => {
                sent.push(state);
              },
            }
          : {}),
        ...(listen
          ? {
              onMprisAction: (cb: (action: MprisAction) => void) => {
                actionListener = cb;
                return unsubscribe;
              },
            }
          : {}),
      };
      window.linerElectron = api as LinerElectronApi;
      root ??= createRoot(container);
      act(() => root!.render(<Probe />));
    },
    unmount,
    tick(positionMs, advanceMs = 250) {
      act(() => {
        usePlayerStore.getState().setPosition(positionMs);
        vi.advanceTimersByTime(advanceMs);
      });
    },
    emit(action) {
      actionListener?.(action as MprisAction);
    },
    cleanup() {
      unmount();
      container.remove();
      delete window.linerElectron;
    },
  };
}
