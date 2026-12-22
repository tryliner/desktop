import React, { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import {
  WindowAnimationContainer,
  useWindowAnimationStore,
} from "./WindowAnimationContainer";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("WindowAnimationContainer", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  const originalEnv = process.env.NODE_ENV;
  const originalElectron = window.linerElectron;

  beforeEach(() => {
    vi.useFakeTimers();
    process.env.NODE_ENV = "production";
    useWindowAnimationStore.getState().resetIdle();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    container = null;
    root = null;
    process.env.NODE_ENV = originalEnv;
    window.linerElectron = originalElectron;
    useWindowAnimationStore.getState().resetIdle();
    vi.useRealTimers();
  });

  it("animates smoothly on minimize and invokes Electron minimize after exit duration", async () => {
    const minimize = vi.fn(async () => {});
    const restoredListeners: Array<() => void> = [];
    window.linerElectron = {
      minimize,
      getTraySettings: vi.fn(async () => ({
        minimizeToTray: false,
        closeToTray: false,
      })),
      onWindowRestored: (cb: () => void) => {
        restoredListeners.push(cb);
        return () => {};
      },
    } as unknown as typeof window.linerElectron;

    act(() => {
      root?.render(
        <WindowAnimationContainer>
          <div>App</div>
        </WindowAnimationContainer>,
      );
    });

    await act(async () => {
      useWindowAnimationStore.getState().triggerMinimize();
      await Promise.resolve();
    });

    expect(useWindowAnimationStore.getState().phase).toBe("minimizing");
    expect(minimize).not.toHaveBeenCalled();

    const wrapper = container?.firstElementChild as HTMLElement;
    expect(wrapper.style.opacity).toBe("0");
    expect(wrapper.style.transform).toContain("scale(0.955)");

    act(() => {
      vi.advanceTimersByTime(175);
    });
    expect(minimize).toHaveBeenCalledTimes(1);

    // Simulate restoring the window: smoothly transitions back to idle with opacity 1
    act(() => {
      restoredListeners.forEach((cb) => cb());
      vi.advanceTimersByTime(500);
    });
    expect(useWindowAnimationStore.getState().phase).toBe("idle");
    expect(wrapper.style.opacity).toBe("1");
    expect(wrapper.style.transform).toBe("none");
  });

  it("uses tray exit curve when minimizeToTray or closeToTray is enabled and resets cleanly on restore", async () => {
    const close = vi.fn(async () => {});
    const restoredListeners: Array<() => void> = [];
    window.linerElectron = {
      close,
      getTraySettings: vi.fn(async () => ({
        minimizeToTray: true,
        closeToTray: true,
      })),
      onWindowRestored: (cb: () => void) => {
        restoredListeners.push(cb);
        return () => {};
      },
    } as unknown as typeof window.linerElectron;

    act(() => {
      root?.render(
        <WindowAnimationContainer>
          <div>App</div>
        </WindowAnimationContainer>,
      );
    });

    await act(async () => {
      useWindowAnimationStore.getState().triggerClose();
      await Promise.resolve();
    });

    expect(useWindowAnimationStore.getState().phase).toBe("minimizing-to-tray");
    const wrapper = container?.firstElementChild as HTMLElement;
    expect(wrapper.style.transform).toContain("translate3d(28px, 28px, 0)");

    act(() => {
      vi.advanceTimersByTime(175);
    });
    expect(close).toHaveBeenCalledTimes(1);

    // Restoring from tray must never stay stuck hidden
    act(() => {
      restoredListeners.forEach((cb) => cb());
      vi.advanceTimersByTime(500);
    });
    expect(useWindowAnimationStore.getState().phase).toBe("idle");
    expect(wrapper.style.opacity).toBe("1");
  });
});
