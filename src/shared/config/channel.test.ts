import { describe, expect, it } from "vitest";
import { shouldResetSessionForBeta } from "./channel";

describe("shouldResetSessionForBeta", () => {
  it("resets pre-beta sessions when beta mode is enforced", () => {
    expect(shouldResetSessionForBeta(null, true)).toBe(true);
    expect(shouldResetSessionForBeta("production", true)).toBe(true);
    expect(shouldResetSessionForBeta("staging", true)).toBe(true);
  });

  it("keeps sessions created inside beta mode", () => {
    expect(shouldResetSessionForBeta("beta", true)).toBe(false);
  });

  it("never resets sessions when beta mode is off", () => {
    expect(shouldResetSessionForBeta(null, false)).toBe(false);
    expect(shouldResetSessionForBeta("production", false)).toBe(false);
    expect(shouldResetSessionForBeta("beta", false)).toBe(false);
  });
});
