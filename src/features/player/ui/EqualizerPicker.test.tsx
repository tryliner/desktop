import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { EqualizerPicker } from "./EqualizerPicker";
import { playerEngine } from "../engine/playerEngine";
import { usePlayerStore } from "../store/playerStore";
import { FLAT_EQ } from "../engine/equalizer";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("framer-motion", () => {
  const cache: Record<string, any> = {};
  return {
    AnimatePresence: ({ children }: any) => <>{children}</>,
    motion: new Proxy(
      {},
      {
        get: (_target, prop: string) => {
          if (!cache[prop]) {
            cache[prop] = React.forwardRef(
              ({ children, className, style, ...props }: any, ref: any) => {
                const cleanProps = { ...props };
                delete cleanProps.layout;
                delete cleanProps.layoutId;
                delete cleanProps.initial;
                delete cleanProps.animate;
                delete cleanProps.exit;
                delete cleanProps.transition;
                return React.createElement(
                  prop,
                  { ref, className, style, ...cleanProps },
                  children,
                );
              },
            );
          }
          return cache[prop];
        },
      },
    ),
  };
});

const CURVE = [6, 5, 4, 2, 0, 0, 0, 0, 0, 0];

describe("EqualizerPicker", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  const resetButton = () =>
    Array.from(container?.querySelectorAll("button") || []).find(
      (b) => b.textContent === "Reset",
    ) as HTMLButtonElement | undefined;

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("resets every band to flat and leaves the EQ switch as it was", () => {
    usePlayerStore.setState({ isEqEnabled: true, eqGains: CURVE });
    const setGainsSpy = vi.spyOn(playerEngine, "setEqGains");
    const setEnabledSpy = vi.spyOn(playerEngine, "setIsEqEnabled");

    act(() => {
      root?.render(<EqualizerPicker />);
    });

    const button = resetButton();
    expect(button).toBeDefined();
    expect(button?.disabled).toBe(false);

    act(() => {
      button?.click();
    });

    expect(setGainsSpy).toHaveBeenCalledWith(FLAT_EQ);
    expect(setEnabledSpy).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().eqGains).toEqual(FLAT_EQ);
    expect(usePlayerStore.getState().isEqEnabled).toBe(true);
    expect(resetButton()?.disabled).toBe(true);
  });

  it("disables reset while the curve is already flat", () => {
    usePlayerStore.setState({ isEqEnabled: false, eqGains: FLAT_EQ });

    act(() => {
      root?.render(<EqualizerPicker />);
    });

    expect(resetButton()?.disabled).toBe(true);
  });
});
