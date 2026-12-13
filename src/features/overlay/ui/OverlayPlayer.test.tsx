import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("@/features/covers/ui/CoverImage", () => ({ default: () => null }));

import { OverlayPlayer } from "./OverlayPlayer";

const playingState = {
  status: "playing",
  track: { id: "a", title: "Song", artist: "Artist", durationMs: 200_000 },
  positionMs: 30_000,
  durationMs: 200_000,
  volume: 1,
  isLiked: false,
};

describe("OverlayPlayer animation loop", () => {
  let container: HTMLDivElement;
  let root: Root;
  let rafCalls: number;
  let props: Record<string, unknown>;

  async function render(next: Record<string, unknown> = {}) {
    props = { ...props, ...next };
    await act(async () => {
      root.render(<OverlayPlayer {...(props as object)} />);
    });
  }

  async function advance(ms: number) {
    await act(async () => {
      vi.advanceTimersByTime(ms);
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    rafCalls = 0;
    props = { state: playingState, visible: false };
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      rafCalls += 1;
      return setTimeout(() => cb(performance.now()), 16) as unknown as number;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("does not animate while the overlay window is hidden", async () => {
    await render();
    await advance(2_000);
    rafCalls = 0;
    await advance(10_000);
    expect(rafCalls).toBe(0);

    await render({ visible: true });
    rafCalls = 0;
    await advance(1_000);
    expect(rafCalls).toBeGreaterThan(10);

    await render({ visible: false });
    await advance(2_000);
    rafCalls = 0;
    await advance(10_000);
    expect(rafCalls).toBe(0);
  });

  it("paints the liked heart in the accent it receives", async () => {
    const liked = { ...playingState, isLiked: true };
    await render({ state: { ...liked, accent: "#FF4545" }, visible: true });
    const heart = () =>
      container.querySelector<HTMLElement>('[aria-label="Unlike"]');
    expect(heart()?.style.color).toBe("rgb(255, 69, 69)");
    await render({ state: { ...liked, accent: "#8D76FF" } });
    expect(heart()?.style.color).toBe("rgb(141, 118, 255)");
  });
});
