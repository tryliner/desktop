import React, { act } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import PageCoverBackdrop from "./PageCoverBackdrop";

describe("PageCoverBackdrop scroll tracking", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it("updates transform when page scroller scrolls down and clears it at top", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/"]}>
          <main style={{ position: "relative", height: "800px" }}>
            <PageCoverBackdrop
              coverSrc="data:image/svg+xml,<svg></svg>"
              isDark={true}
            />
            <div className="overflow-y-auto" style={{ height: "800px" }}>
              <div style={{ height: "2000px" }}>Content</div>
            </div>
          </main>
        </MemoryRouter>,
      );
    });

    const backdropContent = container.querySelector(
      ".will-change-transform",
    ) as HTMLElement;
    expect(backdropContent).toBeDefined();

    const scroller = container.querySelector(".overflow-y-auto") as HTMLElement;
    Object.defineProperty(scroller, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(scroller, "clientHeight", {
      value: 800,
      configurable: true,
    });

    // Scroll down 150px
    scroller.scrollTop = 150;
    await act(async () => {
      scroller.dispatchEvent(new Event("scroll", { bubbles: false }));
      vi.runAllTimers();
    });

    expect(backdropContent.style.transform).toBe("translate3d(0, -150px, 0)");

    // Scroll down 400px
    scroller.scrollTop = 400;
    await act(async () => {
      scroller.dispatchEvent(new Event("scroll", { bubbles: false }));
      vi.runAllTimers();
    });

    expect(backdropContent.style.transform).toBe("translate3d(0, -400px, 0)");

    // Scroll back to top
    scroller.scrollTop = 0;
    await act(async () => {
      scroller.dispatchEvent(new Event("scroll", { bubbles: false }));
      vi.runAllTimers();
    });

    expect(backdropContent.style.transform).toBe("");
  });

  it("ignores scroll events from aside drawer or dialogs", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/"]}>
          <main style={{ position: "relative", height: "800px" }}>
            <PageCoverBackdrop
              coverSrc="data:image/svg+xml,<svg></svg>"
              isDark={true}
            />
            <aside className="overflow-y-auto" style={{ height: "800px" }}>
              <div style={{ height: "2000px" }}>Queue</div>
            </aside>
          </main>
        </MemoryRouter>,
      );
    });

    const backdropContent = container.querySelector(
      ".will-change-transform",
    ) as HTMLElement;
    const aside = container.querySelector("aside") as HTMLElement;
    Object.defineProperty(aside, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(aside, "clientHeight", {
      value: 800,
      configurable: true,
    });

    aside.scrollTop = 250;
    await act(async () => {
      aside.dispatchEvent(new Event("scroll", { bubbles: false }));
      vi.runAllTimers();
    });

    expect(backdropContent.style.transform).toBe("");
  });
});
