import React, { act } from "react";
import { describe, it, expect, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { useWindowState } from "./useWindowState";

function Probe() {
  const { isFullScreen } = useWindowState();
  return <span>{String(isFullScreen)}</span>;
}

describe("useWindowState", () => {
  afterEach(() => {
    Object.defineProperty(document, "fullscreenElement", {
      value: null,
      configurable: true,
    });
  });

  it("follows dom fullscreen and marks the body", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    const change = async (element: Element | null) => {
      Object.defineProperty(document, "fullscreenElement", {
        value: element,
        configurable: true,
      });
      await act(async () => {
        document.dispatchEvent(new Event("fullscreenchange"));
      });
    };

    await act(async () => {
      root.render(<Probe />);
    });
    expect(container.textContent).toBe("false");

    await change(document.body);
    expect(container.textContent).toBe("true");
    expect(document.body.getAttribute("data-edge-to-edge")).toBe("true");

    await change(null);
    expect(container.textContent).toBe("false");

    await act(async () => {
      root.unmount();
    });
  });
});
