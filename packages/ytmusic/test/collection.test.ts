import { describe, expect, it } from "vitest";
import { trackCountFrom } from "../src/mappers/collection";

const runs = (text: string) => ({ runs: [{ text }] });

describe("trackCountFrom", () => {
  it("reads the song count of an album header", () => {
    expect(trackCountFrom(runs("4 songs • 15 minutes"))).toBe(4);
    expect(trackCountFrom(runs("1 song • 3 minutes, 32 seconds"))).toBe(1);
  });

  it("reads a track count with thousands separators", () => {
    expect(trackCountFrom(runs("1,204 tracks"))).toBe(1204);
  });

  it("is undefined without a count", () => {
    expect(trackCountFrom(runs("12,345 views"))).toBeUndefined();
    expect(trackCountFrom(undefined)).toBeUndefined();
  });
});
