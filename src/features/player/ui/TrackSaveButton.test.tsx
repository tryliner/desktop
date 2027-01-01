import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";

let liked = false;
let inAnyPlaylist = false;
let membershipReady = true;
const openAddToPlaylist = vi.fn();
const likeMutate = vi.fn();
const toast = vi.fn();

vi.mock("@/shared/library/useIsTrackLiked", () => ({
  useIsTrackLiked: () => liked,
}));
vi.mock("@/entities/playlist", () => ({
  useIsTrackInAnyPlaylist: () => ({
    inAnyPlaylist,
    ready: membershipReady,
  }),
}));
vi.mock("@/shared/library/useLikedTracks", () => ({
  useToggleTrackLike: () => likeMutate,
}));
vi.mock("@/shared/library/modalStore", () => ({
  useModalStore: {
    getState: () => ({ openAddToPlaylist }),
  },
}));
vi.mock("@/languages", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/shared/ui", () => ({
  useToast: () => ({ toast }),
}));

import TrackSaveButton from "./TrackSaveButton";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;
let host: HTMLElement | null = null;

const buttonProps = {
  id: "track-1",
  title: "Song",
  artists: "Artist",
  coverUrl: "cover.jpg",
  duration: "3:20",
  durationMs: 200_000,
};

function render(outerClick = vi.fn(), outerKeyDown = vi.fn()) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() =>
    root!.render(
      <div onClick={outerClick} onKeyDown={outerKeyDown}>
        <TrackSaveButton {...buttonProps} />
      </div>,
    ),
  );
  return {
    button: host.querySelector("button")!,
    outerClick,
    outerKeyDown,
  };
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});
beforeEach(() => {
  liked = false;
  inAnyPlaylist = false;
  membershipReady = true;
  openAddToPlaylist.mockReset();
  likeMutate.mockReset();
  toast.mockReset();
});
describe("TrackSaveButton", () => {
  it("shows the plus on hover only when the track is not saved", () => {
    const { button } = render();
    expect(button.className).toContain("opacity-0");
    expect(button.className).toContain("group-hover:opacity-100");
    expect(button.querySelector(".bg-accent-brand")).toBeNull();
  });
  it("shows the check when liked or in any playlist", () => {
    liked = true;
    const first = render();
    expect(first.button.className).toContain("opacity-100");
    expect(first.button.className).not.toContain("opacity-0");
    expect(first.button.querySelector(".bg-accent-brand")).not.toBeNull();
    act(() => root?.unmount());
    host?.remove();
    liked = false;
    inAnyPlaylist = true;
    const second = render();
    expect(second.button.querySelector(".bg-accent-brand")).not.toBeNull();
  });
  it("directly likes the track from the plus button without playing the row", () => {
    const { button, outerClick } = render();
    act(() => button.click());
    expect(likeMutate).toHaveBeenCalledWith(
      "track-1",
      expect.objectContaining({ onError: expect.any(Function) }),
    );
    expect(openAddToPlaylist).not.toHaveBeenCalled();
    expect(outerClick).not.toHaveBeenCalled();
  });
  it("opens the add-to-playlist modal from the saved check without playing the row", () => {
    liked = true;
    const { button, outerClick } = render();
    act(() => button.click());
    expect(openAddToPlaylist).toHaveBeenCalledWith({
      id: "track-1",
      title: "Song",
      artists: "Artist",
      coverUrl: "cover.jpg",
      duration: "3:20",
      durationMs: 200_000,
    });
    expect(likeMutate).not.toHaveBeenCalled();
    expect(outerClick).not.toHaveBeenCalled();
  });
  it("waits for playlist membership before enabling the unsaved action", () => {
    membershipReady = false;
    const { button } = render();
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.className).toContain("pointer-events-none");
    act(() => button.click());
    expect(likeMutate).not.toHaveBeenCalled();
    expect(openAddToPlaylist).not.toHaveBeenCalled();
  });
  it("keeps a liked track actionable while membership is still loading", () => {
    liked = true;
    membershipReady = false;
    const { button } = render();
    expect(button.disabled).toBe(false);
    expect(button.className).toContain("opacity-100");
  });
  it("stops activation keys from bubbling to the row", () => {
    const { button, outerKeyDown } = render();
    act(() => {
      button.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    expect(outerKeyDown).not.toHaveBeenCalled();
  });
});
