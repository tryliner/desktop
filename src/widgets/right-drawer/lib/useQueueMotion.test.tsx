// @vitest-environment jsdom
import { act, useRef, type RefObject } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useQueueMotion } from "./useQueueMotion";

const animate = vi.fn();
let skipped: RefObject<boolean>;

function List({
  keys,
  disabled = false,
}: {
  keys: string[];
  disabled?: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  skipped = useQueueMotion({
    listRef,
    scrollRef,
    rowKeys: keys,
    rowHeight: 68,
    disabled,
  });
  return (
    <div ref={listRef}>
      {keys.map((key) => (
        <div key={key} data-queue-row={key} />
      ))}
    </div>
  );
}

const animated = () =>
  animate.mock.contexts.map((row) => (row as HTMLElement).dataset.queueRow);

let root: Root;
let host: HTMLDivElement;

const show = (keys: string[], disabled = false) =>
  act(() => root.render(<List keys={keys} disabled={disabled} />));

describe("queue reorder motion", () => {
  beforeEach(() => {
    animate.mockReset();
    HTMLElement.prototype.animate = animate as never;
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    host = document.createElement("div");
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it("slides moved rows from where they were", () => {
    show(["a", "b", "c"]);
    show(["a", "c", "b"]);

    expect(animated()).toEqual(["c", "b"]);
    expect(animate.mock.calls[0]![0]).toEqual([
      { transform: "translateY(68px)" },
      { transform: "translateY(0)" },
    ]);
  });

  it("fades in rows a reshuffle brings in", () => {
    show(["a", "b"]);
    show(["a", "z"]);

    expect(animated()).toEqual(["z"]);
    expect(animate.mock.calls[0]![0]).toEqual([{ opacity: 0 }, { opacity: 1 }]);
  });

  it("stays still when tracks are only appended", () => {
    show(["a", "b"]);
    show(["a", "b", "c"]);

    expect(animate).not.toHaveBeenCalled();
  });

  it("stays still with reduced motion", () => {
    show(["a", "b"], true);
    show(["b", "a"], true);

    expect(animate).not.toHaveBeenCalled();
  });

  it("does not replay a move the listener already made", () => {
    show(["a", "b"]);
    skipped.current = true;
    show(["b", "a"]);

    expect(animate).not.toHaveBeenCalled();
  });
});
