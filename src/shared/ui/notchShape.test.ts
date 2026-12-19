import { describe, expect, it } from "vitest";
import { NOTCH_HEIGHT, notchShape } from "./notchShape";

describe("notchShape", () => {
  it("keeps the resting shape when fully shown", () => {
    expect(notchShape("center", 100)).toEqual({
      w: 116,
      h: NOTCH_HEIGHT,
      left: 8,
      dx: 0,
      d: "M0 0H116A8 8 0 0 0 108 8V15A15 15 0 0 1 93 30H23A15 15 0 0 1 8 15V8A8 8 0 0 0 0 0Z",
    });
    expect(notchShape("end", 60, 1).dx).toBe(0);
  });

  it("grows out of the edge and stays anchored to its side", () => {
    const half = notchShape("center", 100, 0.5);
    expect(half.w).toBe(116);
    expect(half.dx).toBeGreaterThan(0);
    expect(half.d).toContain(` ${NOTCH_HEIGHT * 0.5}H`);
    expect(notchShape("start", 60, 0.5).dx).toBe(0);
    const end = notchShape("end", 60, 0.5);
    expect(end.dx).toBeGreaterThan(0);
  });

  it("has no area when hidden", () => {
    const hidden = notchShape("center", 100, 0);
    expect(hidden.d).not.toMatch(/V[1-9]/);
    expect(hidden.d).not.toContain("NaN");
  });
});
