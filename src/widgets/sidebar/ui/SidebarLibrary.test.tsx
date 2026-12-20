import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/languages";
import { SidebarLibrary } from "./SidebarLibrary";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
  useReducedMotion: () => false,
  motion: {
    div: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      ...rest
    }: Record<string, unknown> & { children?: ReactNode }) => (
      <div {...rest}>{children}</div>
    ),
  },
}));

vi.mock("@/features/library", () => ({
  CoverCollage: () => <div data-testid="cover-collage" />,
  pinnedFirst: <T,>(items: T[]) => items,
  useExternalItems: () => ({ data: [] }),
  useSidebarPrefsStore: (
    selector: (state: {
      pinnedPlaylistIds: string[];
      showCached: boolean;
      showLocal: boolean;
      pinnedOnly: boolean;
      togglePin: () => void;
      setShowCached: () => void;
      setShowLocal: () => void;
      setPinnedOnly: () => void;
    }) => unknown,
  ) =>
    selector({
      pinnedPlaylistIds: [],
      showCached: true,
      showLocal: true,
      pinnedOnly: false,
      togglePin: () => {},
      setShowCached: () => {},
      setShowLocal: () => {},
      setPinnedOnly: () => {},
    }),
  usePlaylistsList: () => ({
    data: {
      playlists: [
        {
          id: "pl-1",
          title: "Chill Vibes",
          coverUrls: [],
          coverUrl: null,
        },
      ],
    },
  }),
}));

vi.mock("@/features/library/cached", () => ({
  useCachedTracksStore: () => false,
}));

vi.mock("@/features/library/hooks/useLikesCover", () => ({
  useCachedCover: () => "cached.svg",
  useLikesCover: () => "likes.svg",
  useLocalFilesCover: () => "local.svg",
}));

vi.mock("@/features/covers/ui/CoverImage", () => ({
  default: () => <div data-testid="cover-image" />,
}));

function createStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => [...values.keys()][index] ?? null,
    removeItem: (key: string) => values.delete(key),
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function renderSidebarLibrary() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => {
    root.render(
      <I18nProvider>
        <MemoryRouter>
          <SidebarLibrary />
        </MemoryRouter>
      </I18nProvider>,
    );
  });
  return { host, root };
}

describe("SidebarLibrary", () => {
  let mounts: { host: HTMLElement; root: Root }[] = [];

  beforeEach(() => {
    mounts = [];
    vi.stubGlobal("localStorage", createStorage());
    vi.stubGlobal("ResizeObserver", MockResizeObserver);
  });

  afterEach(() => {
    for (const { host, root } of mounts) {
      act(() => root.unmount());
      host.remove();
    }
    vi.unstubAllGlobals();
  });

  it("collapses and expands library shortcuts when clicking the arrow button", () => {
    const mounted = renderSidebarLibrary();
    mounts.push(mounted);

    const toggle = mounted.host.querySelector("button");
    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(
      mounted.host.querySelector('a[aria-label="Chill Vibes"]'),
    ).not.toBeNull();

    act(() => {
      toggle!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(
      mounted.host.querySelector('a[aria-label="Chill Vibes"]'),
    ).toBeNull();
    expect(localStorage.getItem("liner_sidebar_library_expanded")).toBe(
      "false",
    );

    act(() => {
      toggle!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(
      mounted.host.querySelector('a[aria-label="Chill Vibes"]'),
    ).not.toBeNull();
    expect(localStorage.getItem("liner_sidebar_library_expanded")).toBe("true");
  });

  it("restores collapsed state from localStorage", () => {
    localStorage.setItem("liner_sidebar_library_expanded", "false");
    const mounted = renderSidebarLibrary();
    mounts.push(mounted);

    const toggle = mounted.host.querySelector("button");
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(
      mounted.host.querySelector('a[aria-label="Chill Vibes"]'),
    ).toBeNull();
  });
});
