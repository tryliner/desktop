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
  });

  const button = (label: string) =>
    container.querySelector(
      `button[aria-label='${label}']`,
    ) as HTMLButtonElement;

  it("calls the handlers it is given", async () => {
    const onMinimize = vi.fn();
    const onMaximize = vi.fn();
    const onClose = vi.fn();
    await act(async () => {
      root.render(
        <WindowControls
          onMinimize={onMinimize}
          onMaximize={onMaximize}
          onClose={onClose}
        />,
      );
    });
    await act(async () => {
      button("Minimize").click();
      button("Maximize").click();
      button("Close").click();
    });
    expect(onMinimize).toHaveBeenCalledTimes(1);
    expect(onMaximize).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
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
