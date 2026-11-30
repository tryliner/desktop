import { act } from "react";
import { describe, it, expect, afterEach } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { SourceBadge } from "./SourceBadge";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

function render(trackId?: string): string | null {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<SourceBadge trackId={trackId} />));
  return host.querySelector("svg")?.getAttribute("aria-label") ?? null;
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("SourceBadge", () => {
  it("labels SoundCloud tracks", () => {
    expect(render("sc:2265491984")).toBe("SoundCloud");
  });

  it("stays out of the way for YouTube tracks", () => {
    expect(render("qU9mHegkTc4")).toBeNull();
  });

  it("renders nothing without an id", () => {
    expect(render(undefined)).toBeNull();
  });
});
