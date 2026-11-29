import { describe, expect, it } from "vitest";
import { badgeAlignOf } from "./badgeAlign";

describe("badgeAlignOf", () => {
  it("meets the lowercase letters beside a name with nothing tall", () => {
    expect(badgeAlignOf("veyonn")).toBe("x");
    expect(badgeAlignOf("марго")).toBe("x");
    expect(badgeAlignOf("sun_moon")).toBe("x");
  });

  it("meets the capitals beside capitals, digits, tall lowercase or other scripts", () => {
    expect(badgeAlignOf("Veyonn")).toBe("cap");
    expect(badgeAlignOf("123")).toBe("cap");
    expect(badgeAlignOf("kira")).toBe("cap");
    expect(badgeAlignOf("бабочка")).toBe("cap");
    expect(badgeAlignOf("杏里")).toBe("cap");
    expect(badgeAlignOf("")).toBe("cap");
  });
});
