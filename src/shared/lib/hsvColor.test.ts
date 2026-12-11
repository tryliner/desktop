import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex, isHexColor, relativeLuminance } from "./hsvColor";

describe("color", () => {
  it("recognises a six digit hex color only", () => {
    expect(isHexColor("#FAFF6E")).toBe(true);
    expect(isHexColor("#faff6e")).toBe(true);
    expect(isHexColor("FAFF6E")).toBe(false);
    expect(isHexColor("#fff")).toBe(false);
    expect(isHexColor("mono")).toBe(false);
    expect(isHexColor(undefined)).toBe(false);
  });

  it("converts the primaries and greys between hsv and hex", () => {
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe("#FF0000");
    expect(hsvToHex({ h: 120, s: 1, v: 1 })).toBe("#00FF00");
    expect(hsvToHex({ h: 240, s: 1, v: 1 })).toBe("#0000FF");
    expect(hsvToHex({ h: 0, s: 0, v: 1 })).toBe("#FFFFFF");
    expect(hsvToHex({ h: 200, s: 0.5, v: 0 })).toBe("#000000");
    expect(hexToHsv("#FF0000")).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv("#808080").s).toBe(0);
  });

  it("round trips a color through hsv", () => {
    for (const hex of ["#508BFF", "#FAFF6E", "#8D76FF", "#DCF4CA"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });

  it("tells light colors from dark ones", () => {
    expect(relativeLuminance("#FFFFFF")).toBeGreaterThan(0.9);
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FAFF6E")).toBeGreaterThan(0.5);
    expect(relativeLuminance("#8D76FF")).toBeLessThan(0.3);
  });
});
