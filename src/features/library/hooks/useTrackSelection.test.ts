// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useTrackSelection } from "./useTrackSelection";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe("useTrackSelection", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("supports single toggle, shift-range selection, selectAll, and pruning", () => {
    let latest!: ReturnType<typeof useTrackSelection>;

    function Harness({ orderedKeys }: { orderedKeys: readonly string[] }) {
      latest = useTrackSelection({ orderedKeys, enableShortcuts: false });
      return null;
    }

    const keys = ["k0", "k1", "k2", "k3", "k4"];
    act(() => {
      root.render(React.createElement(Harness, { orderedKeys: keys }));
    });

    expect(latest.isSelecting).toBe(false);
    expect(latest.selectedCount).toBe(0);

    act(() => {
      latest.toggle("k1", 1);
    });
    expect(latest.isSelecting).toBe(true);
    expect(latest.selectedIndices).toEqual([1]);

    act(() => {
      latest.toggle("k3", 3, { shiftKey: true });
    });
    expect(latest.selectedIndices).toEqual([1, 2, 3]);

    act(() => {
      root.render(
        React.createElement(Harness, {
          orderedKeys: ["k0", "k1", "k3", "k4"],
        }),
      );
    });
    expect(latest.selectedCount).toBe(2);
    expect(latest.selectedIndices).toEqual([1, 2]);

    act(() => {
      latest.selectAll();
    });
    expect(latest.selectedCount).toBe(4);

    act(() => {
      latest.clear();
    });
    expect(latest.isSelecting).toBe(false);
    expect(latest.selectedCount).toBe(0);
  });

  it("handles toggleSelectionMode and keyboard shortcuts", () => {
    let latest!: ReturnType<typeof useTrackSelection>;

    function Harness({ orderedKeys }: { orderedKeys: readonly string[] }) {
      latest = useTrackSelection({ orderedKeys, enableShortcuts: true });
      return null;
    }

    act(() => {
      root.render(
        React.createElement(Harness, { orderedKeys: ["k0", "k1", "k2"] }),
      );
    });

    act(() => {
      latest.toggleSelectionMode();
    });
    expect(latest.isSelecting).toBe(true);
    expect(latest.selectedCount).toBe(0);

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "a", ctrlKey: true }),
      );
    });
    expect(latest.selectedCount).toBe(3);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(latest.isSelecting).toBe(false);
    expect(latest.selectedCount).toBe(0);
  });
});
