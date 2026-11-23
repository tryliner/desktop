import React, { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import type { FriendEntry, RequestEntry } from "../model/types";
import { PersonList } from "./PersonList";
import { FriendRow } from "./PersonRows";
import { RequestsPane } from "./RequestsPane";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: new Proxy(
    {},
    {
      get:
        (_target, tag: string) =>
        ({
          children,
          layout: _layout,
          layoutId: _layoutId,
          initial: _initial,
          animate: _animate,
          exit: _exit,
          transition: _transition,
          ...rest
        }: Record<string, unknown> & { children?: React.ReactNode }) =>
          React.createElement(tag, rest, children),
    },
  ),
}));

vi.mock("@/languages", () => ({
  useTranslation: () => ({
    locale: "en",
    t: (key: string, vars?: Record<string, string | number>) =>
      vars ? `${key}:${Object.values(vars).join(",")}` : key,
  }),
}));

const person = (id: string) => ({ id, username: id, displayName: id });
const request = (id: string): RequestEntry => ({
  user: person(id),
  createdAt: "2026-11-20T00:00:00Z",
});
const friend = (id: string): FriendEntry => ({
  user: person(id),
  since: "2026-03-05T00:00:00Z",
});

describe("friends panes", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const press = (matcher: (el: HTMLButtonElement) => boolean) => {
    const button = [...container.querySelectorAll("button")].find(matcher);
    expect(button).toBeTruthy();
    act(() => button?.click());
  };

  it("runs the right action for each request button", () => {
    const handlers = {
      onAccept: vi.fn(),
      onDecline: vi.fn(),
      onCancel: vi.fn(),
      onRetry: vi.fn(),
    };
    act(() =>
      root.render(
        <RequestsPane
          incoming={[{ entry: request("greyrock"), accepted: false }]}
          outgoing={[request("lofi")]}
          status="ready"
          {...handlers}
        />,
      ),
    );
    press((el) => el.textContent === "friends.accept");
    press((el) => el.getAttribute("aria-label") === "friends.decline");
    press((el) => el.textContent === "friends.cancel");
    expect(handlers.onAccept).toHaveBeenCalledWith("greyrock");
    expect(handlers.onDecline).toHaveBeenCalledWith("greyrock");
    expect(handlers.onCancel).toHaveBeenCalledWith("lofi");
  });

  it("explains an empty requests tab and counts only pending incoming", () => {
    const noop = vi.fn();
    const props = {
      status: "ready" as const,
      onAccept: noop,
      onDecline: noop,
      onCancel: noop,
      onUndo: noop,
      onRetry: noop,
    };
    act(() =>
      root.render(<RequestsPane incoming={[]} outgoing={[]} {...props} />),
    );
    expect(container.textContent).toContain("friends.empty_requests_title");
    act(() =>
      root.render(
        <RequestsPane
          incoming={[
            { entry: request("a"), accepted: false },
            { entry: request("b"), accepted: true },
          ]}
          outgoing={[]}
          {...props}
        />,
      ),
    );
    expect(container.textContent).toContain("friends.section_incoming1");
  });

  it("filters friends as you type and says when nobody matches", () => {
    const items = [friend("madk1d"), friend("anna"), friend("greyrock")];
    act(() =>
      root.render(
        <PersonList
          items={items}
          personOf={(entry) => entry.user}
          renderRow={(entry) => (
            <FriendRow key={entry.user.id} entry={entry} onRemove={vi.fn()} />
          )}
          status="ready"
          hasMore={false}
          onLoadMore={vi.fn()}
          onRetry={vi.fn()}
          emptyTitle="empty"
          emptyText="text"
        />,
      ),
    );
    const input = container.querySelector("input") as HTMLInputElement;
    const type = (value: string) =>
      act(() => {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set;
        setter?.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    expect(container.textContent).toContain("madk1d");
    type("ann");
    expect(container.textContent).toContain("anna");
    expect(container.textContent).not.toContain("madk1d");
    type("zzz");
    expect(container.textContent).toContain("friends.empty_search");
  });

  it("asks the list for more while a search is open and pages remain", () => {
    const onLoadMore = vi.fn();
    act(() =>
      root.render(
        <PersonList
          items={[friend("a")]}
          personOf={(entry) => entry.user}
          renderRow={(entry) => (
            <FriendRow key={entry.user.id} entry={entry} onRemove={vi.fn()} />
          )}
          status="ready"
          hasMore
          onLoadMore={onLoadMore}
          onRetry={vi.fn()}
          emptyTitle="empty"
          emptyText="text"
        />,
      ),
    );
    expect(onLoadMore).not.toHaveBeenCalled();
    const input = container.querySelector("input") as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, "x");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onLoadMore).toHaveBeenCalled();
  });
});
