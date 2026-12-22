import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DropdownMenuItem } from "@/shared/ui";

const mocks = vi.hoisted(() => ({
  playRelease: vi.fn().mockResolvedValue(undefined),
  openRelease: vi.fn(),
  prefetchCollection: vi.fn(),
  defaultMenuItems: [
    { id: "open-release", label: "Open release", onClick: vi.fn() },
  ] as DropdownMenuItem[],
  lastDropdownProps: null as {
    items: DropdownMenuItem[];
    open?: boolean;
  } | null,
}));

vi.mock("@/features/covers", () => ({
  CoverImage: ({ alt }: { alt: string }) => <img alt={alt} />,
}));
vi.mock("@/languages", () => ({
  useTranslation: () => ({
    t: (key: string, vars?: Record<string, string | number>) =>
      vars?.count !== undefined ? `${vars.count} tracks` : key,
  }),
}));
vi.mock("@/shared/ui", () => ({
  ExplicitBadge: () => <span>E</span>,
  DropdownMenu: (props: { items: DropdownMenuItem[]; open?: boolean }) => {
    mocks.lastDropdownProps = props;
    return props.open ? (
      <div data-testid="menu">{props.items.length}</div>
    ) : null;
  },
}));
vi.mock("../hooks/useCollection", () => ({
  prefetchCollection: mocks.prefetchCollection,
}));
vi.mock("../hooks/useReleaseActions", () => ({
  useReleaseActions: () => ({
    busyAction: null,
    playRelease: mocks.playRelease,
    menuItems: mocks.defaultMenuItems,
  }),
}));
vi.mock("../lib/openRelease", () => ({
  isSingleRelease: (hint: { releaseType?: string; trackCount?: number }) => {
    if (hint.releaseType === "single" || hint.trackCount === 1) return true;
    if (hint.releaseType === "ep") return false;
    if (hint.trackCount !== undefined && hint.trackCount > 1) return false;
    return undefined;
  },
  openRelease: mocks.openRelease,
}));

import AlbumCard from "./AlbumCard";
import ReleaseCard from "./ReleaseCard";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("AlbumCard and ReleaseCard", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    mocks.lastDropdownProps = null;
    vi.clearAllMocks();
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.removeChild(container);
  });

  function render(node: ReactNode) {
    act(() => root.render(<MemoryRouter>{node}</MemoryRouter>));
  }

  it("plays from hover button without navigating and opens default context menu on AlbumCard", () => {
    render(
      <AlbumCard
        id="alb1"
        title="Horizon"
        coverUrl="https://example.test/a.jpg"
        year="2025"
        trackCount={8}
      />,
    );

    const playButton = container.querySelector("button");
    expect(playButton?.getAttribute("aria-label")).toBe("artist.play Horizon");
    act(() => {
      playButton?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });
    expect(mocks.playRelease).toHaveBeenCalledTimes(1);
    expect(mocks.openRelease).not.toHaveBeenCalled();

    act(() => {
      container.firstElementChild?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          clientX: 12,
          clientY: 24,
        }),
      );
    });
    expect(mocks.lastDropdownProps?.open).toBe(true);
    expect(mocks.lastDropdownProps?.items).toEqual(mocks.defaultMenuItems);
  });

  it("preserves custom menuItems and openRelease navigation on AlbumCard", () => {
    const custom: DropdownMenuItem[] = [
      { id: "custom", label: "Custom", onClick: vi.fn() },
    ];
    render(
      <AlbumCard
        id="single-alb"
        title="Solo"
        coverUrl="https://example.test/s.jpg"
        trackCount={1}
        menuItems={custom}
      />,
    );

    expect(mocks.lastDropdownProps?.items).toEqual(custom);
    act(() => {
      container
        .querySelectorAll("a")[1]
        ?.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        );
    });
    expect(mocks.openRelease).toHaveBeenCalledWith(
      "single-alb",
      expect.any(Function),
      { trackCount: 1 },
    );
  });

  it("plays from hover button and preserves openRelease navigation on ReleaseCard", () => {
    render(
      <ReleaseCard
        id="rel1"
        title="Spark"
        coverUrl="https://example.test/r.jpg"
        releaseType="single"
        year="2026"
      />,
    );

    expect(container.textContent).toContain("collection.single");
    act(() => {
      container
        .querySelector("button")
        ?.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        );
    });
    expect(mocks.playRelease).toHaveBeenCalledTimes(1);
    expect(mocks.openRelease).not.toHaveBeenCalled();

    act(() => {
      container
        .querySelectorAll("a")[1]
        ?.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        );
    });
    expect(mocks.openRelease).toHaveBeenCalledWith(
      "rel1",
      expect.any(Function),
      { releaseType: "single" },
    );
  });
});
