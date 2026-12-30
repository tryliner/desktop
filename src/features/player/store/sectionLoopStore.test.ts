import { beforeEach, describe, expect, it } from "vitest";
import { useSectionLoopStore } from "./sectionLoopStore";

const store = () => useSectionLoopStore.getState();

describe("sectionLoopStore", () => {
  beforeEach(() => store().clear());

  it("marks the start, then the end, then clears", () => {
    store().markNext(10_000);
    expect(store().section).toEqual({ startMs: 10_000, endMs: null });
    store().markNext(25_000);
    expect(store().section).toEqual({ startMs: 10_000, endMs: 25_000 });
    store().markNext(12_000);
    expect(store().section).toBeNull();
  });

  it("moves the start when the end would come before it or too close", () => {
    store().markNext(10_000);
    store().markNext(5_000);
    expect(store().section).toEqual({ startMs: 5_000, endMs: null });
    store().markNext(5_900);
    expect(store().section).toEqual({ startMs: 5_900, endMs: null });
  });

  it("keeps the markers at least a second apart when they move", () => {
    store().markNext(10_000);
    store().markNext(25_000);
    store().moveStart(30_000);
    expect(store().section?.startMs).toBe(24_000);
    store().moveEnd(0);
    expect(store().section?.endMs).toBe(25_000);
    store().moveStart(-5);
    expect(store().section?.startMs).toBe(0);
  });

  it("has nothing to move without a section", () => {
    store().moveStart(1_000);
    store().moveEnd(9_000);
    expect(store().section).toBeNull();
  });
});
