import { describe, expect, it } from "vitest";
import { moduleFromApi, isModuleEmpty } from "../api/profileModules";
import { formatClock } from "./formatClock";

describe("now playing module", () => {
  it("maps the api card to a module the socket fills, never empty", () => {
    const module = moduleFromApi({
      id: "now_playing",
      type: "now_playing",
      state: "ready",
      data: {},
    });
    expect(module).toEqual({ id: "now_playing", kind: "now-playing" });
    expect(isModuleEmpty(module)).toBe(false);
  });

  it("writes the clock as minutes and seconds, hours only past one", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(187_000)).toBe("3:07");
    expect(formatClock(3_729_000)).toBe("1:02:09");
    expect(formatClock(-5)).toBe("0:00");
  });
});
