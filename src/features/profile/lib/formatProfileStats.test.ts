import { describe, expect, it } from "vitest";
import { formatListenedTime } from "./formatProfileStats";

const t = (key: string, vars?: Record<string, string | number>) =>
  key === "profile.listened_time"
    ? `${vars?.hours}H ${vars?.minutes} Min`
    : `${vars?.minutes} Min`;

describe("formatListenedTime", () => {
  it("shows only minutes under an hour", () => {
    expect(formatListenedTime(8 * 60_000, t)).toBe("8 Min");
    expect(formatListenedTime(0, t)).toBe("0 Min");
    expect(formatListenedTime(59 * 60_000 + 59_000, t)).toBe("59 Min");
  });

  it("adds the hours from the first full hour", () => {
    expect(formatListenedTime(60 * 60_000, t)).toBe("1H 0 Min");
    expect(formatListenedTime(135 * 60_000, t)).toBe("2H 15 Min");
  });
});
