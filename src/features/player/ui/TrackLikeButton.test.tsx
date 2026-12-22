import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const library = vi.hoisted(() => ({ liked: false, toggleLike: vi.fn() }));

vi.mock("@/features/library/hooks", () => ({
  useIsTrackLiked: () => library.liked,
  useToggleTrackLike: () => library.toggleLike,
}));

import { TrackLikeButton } from "./TrackLikeButton";

describe("TrackLikeButton", () => {
  let container: HTMLDivElement;
  let root: Root;
  const onRowClick = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    library.liked = false;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = () => {
    act(() =>
      root.render(
        <div onClick={onRowClick}>
          <TrackLikeButton trackId="t1" />
        </div>,
      ),
    );
    return container.querySelector("button")!;
  };

  it("toggles the like without playing the row", () => {
    const button = render();
    act(() => button.click());
    expect(library.toggleLike).toHaveBeenCalledWith("t1");
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it.each([true, false])("tells whether the track is liked: %s", (liked) => {
    library.liked = liked;
    expect(render().getAttribute("aria-pressed")).toBe(String(liked));
  });
});
