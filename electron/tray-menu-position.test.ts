import { describe, expect, it } from "vitest";
import { trayMenuPosition, trayMenuSize } from "./tray-menu-position";

const area = { x: 0, y: 0, width: 1920, height: 1032 };
const size = trayMenuSize(true);

describe("trayMenuSize", () => {
  it("is taller with a track", () => {
    expect(trayMenuSize(false)).toEqual({ width: 220, height: 69 });
    expect(trayMenuSize(true)).toEqual({ width: 220, height: 151 });
  });
});

describe("trayMenuPosition", () => {
  it("opens above the cursor on a bottom taskbar", () => {
    expect(trayMenuPosition({ x: 1600, y: 1060 }, area, size)).toEqual({
      x: 1600,
      y: 1032 - size.height,
    });
  });

  it("stays inside the right edge", () => {
    expect(trayMenuPosition({ x: 1910, y: 1060 }, area, size).x).toBe(
      1920 - size.width,
    );
  });

  it("opens below the cursor on a top taskbar", () => {
    const top = { x: 0, y: 48, width: 1920, height: 1032 };
    expect(trayMenuPosition({ x: 1600, y: 20 }, top, size)).toEqual({
      x: 1600,
      y: 48,
    });
  });

  it("stays inside the left edge on a left taskbar", () => {
    const left = { x: 48, y: 0, width: 1872, height: 1080 };
    expect(trayMenuPosition({ x: 20, y: 1000 }, left, size)).toEqual({
      x: 48,
      y: 1000 - size.height,
    });
  });
});
