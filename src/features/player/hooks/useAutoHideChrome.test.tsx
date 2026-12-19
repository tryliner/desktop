import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CHROME_IDLE_MS, useAutoHideChrome } from "./useAutoHideChrome";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function Probe() {
  useAutoHideChrome();
  return null;
}

const chrome = () => document.documentElement.dataset.fsChrome;

beforeEach(async () => {
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  await act(async () => {
    root.render(<Probe />);
  });
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

describe("useAutoHideChrome", () => {
  it("shows the chrome on open and hides it after the idle time", () => {
    expect(chrome()).toBe("visible");
    act(() => {
      vi.advanceTimersByTime(CHROME_IDLE_MS - 1);
    });
    expect(chrome()).toBe("visible");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(chrome()).toBeUndefined();
  });

  it("brings it back on mouse movement and restarts the timer", () => {
    act(() => {
      vi.advanceTimersByTime(CHROME_IDLE_MS);
    });
    window.dispatchEvent(new Event("pointermove"));
    expect(chrome()).toBe("visible");
    act(() => {
      vi.advanceTimersByTime(CHROME_IDLE_MS - 1);
    });
    window.dispatchEvent(new Event("keydown"));
    act(() => {
      vi.advanceTimersByTime(CHROME_IDLE_MS - 1);
    });
    expect(chrome()).toBe("visible");
  });

  it("cleans up when the player closes", () => {
    act(() => root.unmount());
    expect(chrome()).toBeUndefined();
    window.dispatchEvent(new Event("pointermove"));
    expect(chrome()).toBeUndefined();
    root = createRoot(container);
  });
});
