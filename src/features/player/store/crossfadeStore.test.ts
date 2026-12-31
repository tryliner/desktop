import { describe, expect, it } from "vitest";
import { useCrossfadeStore } from "./crossfadeStore";

function hydrate(saved: unknown) {
  const { merge } = useCrossfadeStore.persist.getOptions();
  return merge!(saved, useCrossfadeStore.getState());
}

describe("crossfadeStore hydration", () => {
  it("keeps a saved setting", () => {
    expect(hydrate({ enabled: true, seconds: 9 })).toMatchObject({
      enabled: true,
      seconds: 9,
    });
  });

  it("clamps broken or out of range seconds", () => {
    expect(hydrate({ seconds: Number.NaN }).seconds).toBe(6);
    expect(hydrate({ seconds: "8" }).seconds).toBe(6);
    expect(hydrate({ seconds: 40 }).seconds).toBe(15);
    expect(hydrate({ seconds: 0 }).seconds).toBe(1);
  });

  it("stays off unless enabled was saved as true", () => {
    expect(hydrate(undefined).enabled).toBe(false);
    expect(hydrate({ enabled: "yes" }).enabled).toBe(false);
  });

  it("keeps the setters after merging", () => {
    const state = hydrate({ enabled: true, seconds: 3 });
    expect(typeof state.setEnabled).toBe("function");
    expect(typeof state.setSeconds).toBe("function");
  });
});
