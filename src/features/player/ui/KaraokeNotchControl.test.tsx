import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KaraokeNotchControl } from "./KaraokeNotchControl";
import { playerEngine } from "../engine/playerEngine";
import { usePlayerStore } from "../store/playerStore";
import {
  DEFAULT_VOCAL_REMOVER_LEVEL,
  DEFAULT_VOCAL_REMOVER_MODE,
} from "../engine/vocalRemover";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  motion: {
    div: ({
      children,
      className,
      onClick,
    }: {
      children?: React.ReactNode;
      className?: string;
      onClick?: React.MouseEventHandler<HTMLDivElement>;
    }) => (
      <div className={className} onClick={onClick}>
        {children}
      </div>
    ),
  },
}));

describe("KaraokeNotchControl", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    usePlayerStore.setState({
      vocalRemoverEnabled: false,
      vocalRemoverLevel: DEFAULT_VOCAL_REMOVER_LEVEL,
      vocalRemoverMode: DEFAULT_VOCAL_REMOVER_MODE,
    });
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    container = null;
    root = null;
    vi.restoreAllMocks();
  });

  it("opens popover, toggles vocal remover, adjusts reduction, and closes on Escape", () => {
    const enableSpy = vi.spyOn(playerEngine, "setVocalRemoverEnabled");
    const levelSpy = vi.spyOn(playerEngine, "setVocalRemoverLevel");

    act(() => {
      root?.render(<KaraokeNotchControl />);
    });

    const trigger = container?.querySelector(
      'button[aria-label="Karaoke"]',
    ) as HTMLButtonElement | null;
    expect(trigger).not.toBeNull();
    expect(trigger?.getAttribute("aria-pressed")).toBe("false");

    act(() => {
      trigger?.click();
    });

    const toggle = container?.querySelector(
      'button[role="switch"]',
    ) as HTMLButtonElement | null;
    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute("aria-checked")).toBe("false");

    act(() => {
      toggle?.click();
    });
    expect(enableSpy).toHaveBeenCalledWith(true);
    expect(trigger?.getAttribute("aria-pressed")).toBe("true");
    expect(trigger?.textContent).toContain("85%");

    const slider = container?.querySelector(
      '[role="slider"]',
    ) as HTMLDivElement | null;
    expect(slider).not.toBeNull();

    act(() => {
      slider?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    expect(levelSpy).toHaveBeenCalledWith(0.86);

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(container?.querySelector('button[role="switch"]')).toBeNull();
  });

  it("restores default level when enabled from 0%", () => {
    usePlayerStore.setState({
      vocalRemoverEnabled: false,
      vocalRemoverLevel: 0,
    });

    act(() => {
      root?.render(<KaraokeNotchControl />);
    });

    const trigger = container?.querySelector(
      'button[aria-label="Karaoke"]',
    ) as HTMLButtonElement | null;
    act(() => {
      trigger?.click();
    });

    const toggle = container?.querySelector(
      'button[role="switch"]',
    ) as HTMLButtonElement | null;
    act(() => {
      toggle?.click();
    });

    expect(usePlayerStore.getState().vocalRemoverEnabled).toBe(true);
    expect(usePlayerStore.getState().vocalRemoverLevel).toBe(
      DEFAULT_VOCAL_REMOVER_LEVEL,
    );
  });

  it("switches between remove vocals and isolate voice modes", () => {
    const modeSpy = vi.spyOn(playerEngine, "setVocalRemoverMode");

    act(() => {
      root?.render(<KaraokeNotchControl />);
    });

    const trigger = container?.querySelector(
      'button[aria-label="Karaoke"]',
    ) as HTMLButtonElement | null;
    act(() => {
      trigger?.click();
    });

    const buttons = Array.from(
      container?.querySelectorAll('div[role="group"] button') ?? [],
    ) as HTMLButtonElement[];
    expect(buttons).toHaveLength(2);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[1].getAttribute("aria-pressed")).toBe("false");

    act(() => {
      buttons[1].click();
    });

    expect(modeSpy).toHaveBeenCalledWith("isolate");
    expect(usePlayerStore.getState().vocalRemoverMode).toBe("isolate");
    expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
  });
});
