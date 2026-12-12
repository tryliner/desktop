import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex, normalizeHex } from "./color";

describe("color", () => {
  it("normalizes short and bare hex", () => {
    expect(normalizeHex("ABC")).toBe("#aabbcc");
    expect(normalizeHex(" #11998E ")).toBe("#11998e");
    expect(normalizeHex("#12345")).toBeNull();
    expect(normalizeHex("zzz")).toBeNull();
  });

  it("round-trips through hsv", () => {
    for (const hex of ["#000000", "#ffffff", "#ff0000", "#11998e", "#7b2ff7"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });

  it("reads pure hues", () => {
    expect(hexToHsv("#00ff00")).toEqual({ h: 120, s: 1, v: 1 });
    expect(hexToHsv("#808080").s).toBe(0);
  });
});
