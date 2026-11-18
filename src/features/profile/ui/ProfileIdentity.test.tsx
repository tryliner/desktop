import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { ProfileAbout } from "./ProfileIdentity";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/languages", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      if (key === "profile.no_bio") return "No bio yet";
      if (key === "profile.no_name") return "No name yet";
      return key;
    },
  }),
}));

describe("ProfileAbout", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("renders placeholder when bio is undefined", () => {
    act(() => {
      root.render(<ProfileAbout />);
    });

    const p = container.querySelector("p");
    expect(p).not.toBeNull();
    expect(p?.textContent).toBe("No bio yet");
    expect(p?.className).toContain("text-text-tertiary");
    expect(p?.className).toContain("select-none");
  });

  it("renders placeholder when bio is null", () => {
    act(() => {
      root.render(<ProfileAbout bio={null} />);
    });

    const p = container.querySelector("p");
    expect(p).not.toBeNull();
    expect(p?.textContent).toBe("No bio yet");
    expect(p?.className).toContain("text-text-tertiary");
    expect(p?.className).toContain("select-none");
  });

  it("renders placeholder when bio is empty or only whitespace", () => {
    act(() => {
      root.render(<ProfileAbout bio="   " />);
    });

    const p = container.querySelector("p");
    expect(p).not.toBeNull();
    expect(p?.textContent).toBe("No bio yet");
    expect(p?.className).toContain("text-text-tertiary");
  });

  it("renders bio text when bio is provided", () => {
    act(() => {
      root.render(<ProfileAbout bio="Lover of electronic music" />);
    });

    const p = container.querySelector("p");
    expect(p).not.toBeNull();
    expect(p?.textContent).toBe("Lover of electronic music");
    expect(p?.className).toContain("text-text-secondary");
    expect(p?.className).toContain("select-text");
  });
});
