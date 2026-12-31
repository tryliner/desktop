import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DragEvent } from "react";
import type { LibraryItemViewModel } from "../types";
import {
  PLAYLIST_DRAG_MIME,
  isDraggablePlaylist,
  usePlaylistDragReorder,
  type PlaylistDragHandlers,
} from "./usePlaylistDragReorder";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function makeItem(
  id: string,
  overrides: Partial<LibraryItemViewModel> = {},
): LibraryItemViewModel {
  return {
    id,
    title: `Item ${id}`,
    subtitle: "3 tracks",
    imageUrl: "",
    kind: "playlist",
    href: `/library/playlist?id=${id}`,
    addedAt: "2026-01-01T00:00:00.000Z",
    isOwned: true,
    ...overrides,
  };
}

function makeDragEvent(
  initialData: Record<string, string> = {},
  target: HTMLElement = document.createElement("div"),
) {
  const store = new Map<string, string>(Object.entries(initialData));
  const preventDefault = vi.fn();
  const stopPropagation = vi.fn();
  const event = {
    target,
    currentTarget: target,
    relatedTarget: null,
    preventDefault,
    stopPropagation,
    dataTransfer: {
      effectAllowed: "none",
      dropEffect: "none",
      setData: (type: string, value: string) => {
        store.set(type, value);
      },
      getData: (type: string) => store.get(type) ?? "",
    },
  } as unknown as DragEvent<HTMLElement>;
  return { event, store, preventDefault, stopPropagation };
}

describe("isDraggablePlaylist", () => {
  it("allows only user-owned playlists", () => {
    expect(isDraggablePlaylist(makeItem("p1"))).toBe(true);
    expect(isDraggablePlaylist(makeItem("ext", { isOwned: false }))).toBe(
      false,
    );
    expect(
      isDraggablePlaylist(
        makeItem("yt", { isOwned: false, source: "youtube" }),
      ),
    ).toBe(false);
    expect(
      isDraggablePlaylist(makeItem("alb", { kind: "album", isOwned: false })),
    ).toBe(false);
    expect(
      isDraggablePlaylist(makeItem("art", { kind: "artist", isOwned: false })),
    ).toBe(false);
  });
});

describe("usePlaylistDragReorder", () => {
  let container: HTMLDivElement;
  let root: Root;
  let getHandlers: (item: LibraryItemViewModel) => PlaylistDragHandlers;

  function Harness({
    items,
    enabled,
    onReorder,
  }: {
    items: LibraryItemViewModel[];
    enabled: boolean;
    onReorder?: (fromId: string, toId: string) => void;
  }) {
    const hook = usePlaylistDragReorder(items, enabled, onReorder);
    getHandlers = hook.getHandlers;
    return null;
  }

  beforeEach(() => {
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
  });

  it("tracks drag direction and invokes onReorder on drop", () => {
    const items = [
      makeItem("p1"),
      makeItem("alb1", { kind: "album", isOwned: false }),
      makeItem("p2"),
      makeItem("p3"),
    ];
    const onReorder = vi.fn();

    act(() => {
      root.render(
        <Harness items={items} enabled={true} onReorder={onReorder} />,
      );
    });

    expect(getHandlers(items[0]!).draggable).toBe(true);
    expect(getHandlers(items[1]!).draggable).toBe(false);

    const start = makeDragEvent();
    act(() => getHandlers(items[0]!).onDragStart?.(start.event));
    expect(start.store.get(PLAYLIST_DRAG_MIME)).toBe("p1");
    expect(getHandlers(items[0]!).isDragging).toBe(true);

    const overForward = makeDragEvent();
    act(() => getHandlers(items[3]!).onDragOver?.(overForward.event));
    expect(overForward.preventDefault).toHaveBeenCalled();
    expect(getHandlers(items[3]!).dropEdge).toBe("after");

    const drop = makeDragEvent();
    act(() => getHandlers(items[3]!).onDrop?.(drop.event));
    expect(onReorder).toHaveBeenCalledWith("p1", "p3");
    expect(getHandlers(items[0]!).isDragging).toBe(false);
    expect(getHandlers(items[3]!).dropEdge).toBeNull();
  });

  it("marks dropEdge as before when dragging backward and ignores external drops", () => {
    const items = [makeItem("p1"), makeItem("p2"), makeItem("p3")];
    const onReorder = vi.fn();

    act(() => {
      root.render(
        <Harness items={items} enabled={true} onReorder={onReorder} />,
      );
    });

    const externalDrop = makeDragEvent();
    act(() => getHandlers(items[0]!).onDrop?.(externalDrop.event));
    expect(onReorder).not.toHaveBeenCalled();
    expect(externalDrop.preventDefault).not.toHaveBeenCalled();

    act(() => getHandlers(items[2]!).onDragStart?.(makeDragEvent().event));
    act(() => getHandlers(items[0]!).onDragOver?.(makeDragEvent().event));
    expect(getHandlers(items[0]!).dropEdge).toBe("before");

    act(() => getHandlers(items[0]!).onDrop?.(makeDragEvent().event));
    expect(onReorder).toHaveBeenCalledWith("p3", "p1");
  });

  it("disables dragging when disabled or fewer than two owned playlists exist", () => {
    const onReorder = vi.fn();
    const twoItems = [makeItem("p1"), makeItem("p2")];

    act(() => {
      root.render(
        <Harness items={twoItems} enabled={false} onReorder={onReorder} />,
      );
    });
    expect(getHandlers(twoItems[0]!).draggable).toBe(false);

    const singleOwned = [makeItem("p1"), makeItem("ext", { isOwned: false })];
    act(() => {
      root.render(
        <Harness items={singleOwned} enabled={true} onReorder={onReorder} />,
      );
    });
    expect(getHandlers(singleOwned[0]!).draggable).toBe(false);
  });

  it("prevents drag start from nested buttons", () => {
    const items = [makeItem("p1"), makeItem("p2")];
    const onReorder = vi.fn();

    act(() => {
      root.render(
        <Harness items={items} enabled={true} onReorder={onReorder} />,
      );
    });

    const button = document.createElement("button");
    const start = makeDragEvent({}, button);
    act(() => getHandlers(items[0]!).onDragStart?.(start.event));
    expect(start.preventDefault).toHaveBeenCalled();
    expect(getHandlers(items[0]!).isDragging).toBe(false);
  });
});
