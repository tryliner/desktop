import { describe, expect, it } from "vitest";
import { lyricLines } from "./lyricLines";

describe("lyricLines", () => {
  it("reads synced lyrics once per line, without blanks or repeats", () => {
    const lrc = [
      "[00:01.00] Never gonna give you up",
      "[00:03.00] ",
      "[00:05.00] Never gonna let you down",
      "[00:07.00] Never gonna give you up",
      "[00:09.00] ♪",
    ].join("\n");
    expect(lyricLines(lrc, "lrc")).toEqual([
      "Never gonna give you up",
      "Never gonna let you down",
    ]);
  });

  it("splits plain text and drops lines the api would refuse", () => {
    const plain = `First line\n\n   Second   line  \n${"x".repeat(201)}`;
    expect(lyricLines(plain, "plain")).toEqual(["First line", "Second line"]);
  });
});
