import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("@/entities/cover/ui/CoverImage", () => ({ default: () => null }));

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
  let visibility: ((visible: boolean) => void) | null;
  let pushState: ((state: unknown) => void) | null;
  let initialState: Record<string, unknown>;

  async function mount() {
    window.linerElectron = {
      platform: "win32",
      getOverlayInitialState: () => Promise.resolve(initialState),
      onOverlayState: (cb: (state: unknown) => void) => {
        pushState = cb;
        return () => {};
      },
      onOverlayVisibility: (cb: (visible: boolean) => void) => {
        visibility = cb;
        return () => {};
      },
      overlayReady: () => {},
      sendOverlayAction: () => {},
    } as never;
    await act(async () => {
      root.render(<OverlayPlayer />);
    });
    await act(async () => {
      await Promise.resolve();
    });
  }

  async function advance(ms: number) {
    await act(async () => {
      vi.advanceTimersByTime(ms);
    });
  }

  function progressPercent() {
    const bar = Array.from(
      container.querySelectorAll<HTMLElement>("[style]"),
    ).find((el) => el.style.width.endsWith("%"));
    return bar ? parseFloat(bar.style.width) : NaN;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    rafCalls = 0;
    visibility = null;
    pushState = null;
    initialState = { ...playingState };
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
    delete window.linerElectron;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("disables transport but not likes while following a room", async () => {
    initialState = { ...playingState, transportLocked: true };
    await mount();
    const button = (name: string) =>
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="' + name + '"]',
      )!;
    for (const name of ["Previous", "Next"])
      expect(button(name).disabled).toBe(true);
    expect(button("Pause").disabled).toBe(false);
    expect(button("Like").disabled).toBe(false);
    await act(async () =>
      pushState?.({ ...playingState, transportLocked: false }),
    );
    expect(button("Pause").disabled).toBe(false);
  });

  it("does not animate while the overlay window is hidden", async () => {
    await mount();
    await advance(2_000);
    rafCalls = 0;
    await advance(10_000);
    const hidden = rafCalls;

    await act(async () => visibility?.(true));
    await act(async () => {
      await Promise.resolve();
    });
    rafCalls = 0;
    await advance(1_000);
    const shown = rafCalls;

    await act(async () => visibility?.(false));
    await advance(2_000);
    rafCalls = 0;
    await advance(10_000);
    const hiddenAgain = rafCalls;
    process.stdout.write(
      `[perf] overlay rAF calls: 10s hidden ${hidden}, 1s shown ${shown}, 10s hidden again ${hiddenAgain}\n`,
    );

    expect(hidden).toBe(0);
    expect(shown).toBeGreaterThan(10);
    expect(hiddenAgain).toBe(0);
    expect(pushState).not.toBeNull();
  });

  it("paints the liked heart in the accent it receives", async () => {
    initialState = { ...playingState, isLiked: true, accent: "#FF4545" };
    await mount();
    const heart = () =>
      container.querySelector<HTMLElement>('[aria-label="Unlike"]');
    expect(heart()?.style.color).toBe("rgb(255, 69, 69)");
    await act(async () =>
      pushState?.({ ...playingState, isLiked: true, accent: "#8D76FF" }),
    );
    expect(heart()?.style.color).toBe("rgb(141, 118, 255)");
  });

  it("sings on without a jump through volume changes and likes", async () => {
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const state = () => ({
      ...playingState,
      positionAt: Date.parse("2026-01-01T00:00:00Z"),
      lyrics: {
        trackId: "a",
        wordLevel: true,
        lines: [
          {
            t: 30_000,
            text: "one two three",
            words: [
              { t: 30_000, e: 31_000, text: "one " },
              { t: 31_000, e: 32_000, text: "two " },
              { t: 32_000, e: 40_000, text: "three" },
            ],
          },
        ],
      },
    });
    const width = vi
      .spyOn(HTMLElement.prototype, "offsetWidth", "get")
      .mockReturnValue(100);
    const left = vi
      .spyOn(HTMLElement.prototype, "offsetLeft", "get")
      .mockImplementation(function (this: HTMLElement) {
        return [...this.parentElement!.children].indexOf(this) * 100;
      });
    initialState = { ...state(), visible: true };
    await mount();
    await advance(2_400);
    const row = () =>
      Array.from(container.querySelectorAll<HTMLElement>("span")).find(
        (el) => el.textContent === "three" && !el.children.length,
      )!.parentElement!;
    const shift = () => parseFloat(row().style.transform.split("(")[1]!);
    const fill = () =>
      parseFloat(
        (row().lastElementChild as HTMLElement).style.backgroundPosition,
      );
    const moves: number[] = [];
    const fills: number[] = [];
    for (let i = 0; i < 20; i++) {
      const before = [shift(), fill()] as const;
      await act(async () =>
        pushState?.({ ...state(), volume: i / 20, isLiked: i % 2 === 0 }),
      );
      await advance(16);
      moves.push(Math.abs(shift() - before[0]));
      fills.push(before[1] - fill());
    }
    width.mockRestore();
    left.mockRestore();
    expect(Math.max(...moves)).toBeLessThan(10);
    expect(Math.min(...fills)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...fills)).toBeLessThan(1);
  });

  it("ticks when the window was revealed before the page listened for it", async () => {
    initialState = { ...playingState, visible: true };
    await mount();
    rafCalls = 0;
    await advance(1_000);
    expect(rafCalls).toBeGreaterThan(10);
  });

  it("starts from the position extrapolated since the state was sampled", async () => {
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    initialState = {
      ...playingState,
      positionMs: 30_000,
      positionAt: Date.now() - 20_000,
    };
    await mount();
    await act(async () => visibility?.(true));
    await act(async () => {
      await Promise.resolve();
    });
    await advance(100);
    expect(progressPercent()).toBeGreaterThan(24.9);
    expect(progressPercent()).toBeLessThan(25.5);
  });
});
