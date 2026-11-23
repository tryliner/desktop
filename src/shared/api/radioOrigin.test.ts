import { beforeEach, describe, expect, it } from "vitest";
import {
  forgetRadioOrigins,
  radioPlayContext,
  rememberRadioOrigin,
  waveBatchOf,
} from "./radioOrigin";

describe("radio origin", () => {
  beforeEach(() => forgetRadioOrigins());

  it("tags a radio play with the station that served the track", () => {
    rememberRadioOrigin(["a", "b"], "liner:station-1");
    expect(radioPlayContext({ type: "radio", id: "seed" }, "a")).toEqual({
      type: "radio",
      id: "liner:station-1",
    });
  });

  it("keeps the seed context for tracks no station served", () => {
    expect(radioPlayContext({ type: "radio", id: "seed" }, "seed")).toEqual({
      type: "radio",
      id: "seed",
    });
  });

  it("leaves plays outside radio untouched", () => {
    rememberRadioOrigin(["a"], "liner:station-1");
    expect(radioPlayContext({ type: "playlist", id: "p1" }, "a")).toEqual({
      type: "playlist",
      id: "p1",
    });
    expect(radioPlayContext(undefined, "a")).toBeUndefined();
  });

  it("tags a wave play with the batch that served the track", () => {
    rememberRadioOrigin(["a"], "wave:batch-1");
    expect(radioPlayContext({ type: "wave", id: "client-uuid" }, "a")).toEqual({
      type: "wave",
      id: "batch-1",
    });
  });

  it("keeps the wave context for tracks no batch served", () => {
    rememberRadioOrigin(["a"], "liner:station-1");
    expect(radioPlayContext({ type: "wave", id: "client-uuid" }, "a")).toEqual({
      type: "wave",
      id: "client-uuid",
    });
    expect(radioPlayContext({ type: "wave", id: "client-uuid" }, "z")).toEqual({
      type: "wave",
      id: "client-uuid",
    });
  });

  it("names the wave batch of a served track and nothing else", () => {
    rememberRadioOrigin(["a"], "wave:batch-1");
    rememberRadioOrigin(["b"], "liner:station-1");
    expect(waveBatchOf("a")).toBe("batch-1");
    expect(waveBatchOf("b")).toBeUndefined();
    expect(waveBatchOf("z")).toBeUndefined();
  });

  it("uses the latest station when a track is served again", () => {
    rememberRadioOrigin(["a"], "youtube:seed");
    rememberRadioOrigin(["a"], "liner:station-2");
    expect(radioPlayContext({ type: "radio" }, "a")?.id).toBe(
      "liner:station-2",
    );
  });
});
