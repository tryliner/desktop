import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api";
import {
  PlaylistCoverError,
  centerCropOf,
  checkPickedFile,
  outputSideOf,
  playlistCoverErrorKey,
} from "./playlistCover";

const file = (type: string, size = 1000) =>
  new File([new Uint8Array(size)], "cover", { type });

describe("centerCropOf", () => {
  it("takes the centered square of a wide image", () => {
    expect(centerCropOf(2000, 1000)).toEqual({ x: 500, y: 0, side: 1000 });
  });

  it("takes the centered square of a tall image", () => {
    expect(centerCropOf(1000, 3000)).toEqual({ x: 0, y: 1000, side: 1000 });
  });

  it("keeps a square image whole", () => {
    expect(centerCropOf(800, 800)).toEqual({ x: 0, y: 0, side: 800 });
  });
});

describe("outputSideOf", () => {
  it("caps big crops and keeps small ones above the api minimum", () => {
    expect(outputSideOf({ x: 0, y: 0, side: 4000 })).toBe(1024);
    expect(outputSideOf({ x: 0, y: 0, side: 600 })).toBe(600);
    expect(outputSideOf({ x: 0, y: 0, side: 120 })).toBe(200);
  });
});

describe("checkPickedFile", () => {
  it("accepts png, jpeg and webp", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"]) {
      expect(checkPickedFile(file(type))).toBeNull();
    }
  });

  it("refuses gifs as animated, other types as wrong type and huge files", () => {
    expect(checkPickedFile(file("image/gif"))).toBe("image_animated");
    expect(checkPickedFile(file("image/svg+xml"))).toBe("image_type");
    expect(checkPickedFile(file("application/pdf"))).toBe("image_type");
    expect(checkPickedFile(file("image/png", 41 * 1024 * 1024))).toBe(
      "image_too_big",
    );
  });
});

describe("playlistCoverErrorKey", () => {
  it("maps api codes to user messages", () => {
    const of = (code: string, message = "x") =>
      new ApiError(400, message, code);
    expect(playlistCoverErrorKey(of("MEDIA_UNAVAILABLE"))).toBe(
      "media_unavailable",
    );
    expect(playlistCoverErrorKey(of("RATE_LIMITED"))).toBe("rate_limited");
    expect(playlistCoverErrorKey(of("IMAGE_TOO_SMALL"))).toBe(
      "image_too_small",
    );
    expect(playlistCoverErrorKey(of("UNSUPPORTED_IMAGE", "Animated"))).toBe(
      "image_animated",
    );
    expect(playlistCoverErrorKey(of("UNSUPPORTED_IMAGE"))).toBe("image_type");
  });

  it("keeps its own errors and falls back for the rest", () => {
    expect(playlistCoverErrorKey(new PlaylistCoverError("upload_failed"))).toBe(
      "upload_failed",
    );
    expect(playlistCoverErrorKey(new Error("boom"))).toBe("failed");
  });
});
