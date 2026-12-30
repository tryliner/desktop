import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlayerStore } from "../store/playerStore";
import { useSectionLoopStore } from "../store/sectionLoopStore";
import { SectionLoopMarkers } from "./SectionLoopMarkers";
import { SectionLoopRow } from "./speed/SectionLoopRow";

describe("section loop controls", () => {
  let container: HTMLDivElement;
  let root: Root;

  const marker = (edge: string) =>
    container.querySelector<HTMLElement>(`[data-loop-marker="${edge}"]`);
  const pointer = (type: string, clientX: number) =>
    new MouseEvent(type, { bubbles: true, clientX });

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    localStorage.setItem("liner_locale", "en");
    usePlayerStore.setState({
      currentTrack: {
        id: "a",
        title: "a",
        artists: "",
        coverUrl: "",
        durationMs: 100_000,
        playCount: 0,
      },
      positionMs: 20_000,
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <>
          <SectionLoopRow />
          <SectionLoopMarkers durationMs={100_000} />
        </>,
      ),
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useSectionLoopStore.getState().clear();
    usePlayerStore.getState().resetPlayback();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("marks both ends at the playback position and then clears them", () => {
    const button = container.querySelector("button");
    expect(button?.textContent).toBe("Set start");
    act(() => button?.click());
    expect(marker("start")?.style.left).toBe("20%");
    expect(button?.textContent).toBe("Set end");
    expect(container.textContent).toContain("Starts at 0:20");
    expect(marker("end")).toBeNull();

    act(() => usePlayerStore.setState({ positionMs: 50_000 }));
    act(() => button?.click());
    expect(marker("end")?.style.left).toBe("50%");
    expect(button?.textContent).toBe("Clear");
    expect(container.textContent).toContain("0:20 \u2013 0:50");

    act(() => button?.click());
    expect(marker("start")).toBeNull();
  });

  it("moves an end only when its marker is let go", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 14),
    );
    act(() =>
      useSectionLoopStore.setState({
        section: { startMs: 20_000, endMs: 50_000 },
      }),
    );
    act(() => void marker("end")?.dispatchEvent(pointer("pointerdown", 100)));
    act(() => void marker("end")?.dispatchEvent(pointer("pointermove", 160)));
    expect(marker("end")?.style.left).toBe("80%");
    expect(useSectionLoopStore.getState().section?.endMs).toBe(50_000);

    act(() => void marker("end")?.dispatchEvent(pointer("pointerup", 160)));
    expect(useSectionLoopStore.getState().section?.endMs).toBe(80_000);
  });
});
