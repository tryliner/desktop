import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, Root } from "react-dom/client";
import WindowControls from "./WindowControls";

describe("WindowControls", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    delete window.liner;
  });

  const button = (label: string) =>
    container.querySelector(
      `button[aria-label='${label}']`,
    ) as HTMLButtonElement;

  it("sends native commands and follows window manager changes", async () => {
    const send = vi.fn();
    window.liner = { send };
    await act(async () => root.render(<WindowControls />));
    expect(send).toHaveBeenCalledWith(
      JSON.stringify({ type: "window", action: { type: "getState" } }),
    );
    await act(async () => {
      button("Minimize").click();
      button("Maximize").click();
    });
    const state = {
      maximized: true,
      fullscreen: false,
      minimized: false,
      focused: true,
      alwaysOnTop: false,
    };
    await act(async () => window.liner?.receive?.({ type: "window", state }));
    expect(button("Restore")).toBeTruthy();
    expect(document.body.dataset.edgeToEdge).toBe("true");
    await act(async () => {
      window.liner?.receive?.({
        type: "window",
        state: { ...state, fullscreen: true },
      });
    });
    expect(button("Minimize").disabled).toBe(true);
    button("Close").click();
    expect(
      send.mock.calls.map(([json]) => JSON.parse(json).action.type),
    ).toEqual(["getState", "minimize", "toggleMaximize", "close"]);
  });

  it("disables the buttons that have no handler", async () => {
    await act(async () => {
      root.render(<WindowControls />);
    });
    expect(button("Minimize").disabled).toBe(true);
    expect(button("Maximize").disabled).toBe(true);
    expect(button("Close").disabled).toBe(true);
  });
});
