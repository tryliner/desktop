import React, { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { ProfileActions } from "./ProfileActions";
import type { ProfileFriends, ProfileFriendship } from "../model/types";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/languages", () => ({
  useTranslation: () => ({
    locale: "en",
    t: (key: string, vars?: Record<string, string | number>) =>
      vars ? `${key}:${Object.values(vars).join(",")}` : key,
  }),
}));

const FRIENDS: ProfileFriends = { count: 12, online: 0, preview: [] };
const LINKS = { discord: "@v0rt1s" };
const noop = () => undefined;

describe("ProfileActions", () => {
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

  function render(props: Parameters<typeof ProfileActions>[0]) {
    act(() => root.render(<ProfileActions {...props} />));
  }

  const button = (label: string) =>
    container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  const hasText = (label: string) => button(label)?.textContent === label;

  it("keeps full labels on two rows when the profile has no friends", () => {
    render({ links: LINKS, onShare: noop, onEdit: noop });
    expect(container.querySelectorAll(".flex-nowrap")).toHaveLength(2);
    expect(hasText("profile.share")).toBe(true);
    expect(hasText("profile.edit_profile")).toBe(true);
  });

  it("collapses share and edit to icons next to the discord handle", () => {
    render({ links: LINKS, friends: FRIENDS, onShare: noop, onEdit: noop });
    expect(container.querySelectorAll(".flex-nowrap")).toHaveLength(1);
    expect(hasText("profile.share")).toBe(false);
    expect(hasText("profile.edit_profile")).toBe(false);
    expect(container.textContent).toContain("@v0rt1s");
  });

  it("keeps share labelled when nothing else in the row is full size", () => {
    render({ friends: FRIENDS, onShare: noop, onEdit: noop });
    expect(hasText("profile.share")).toBe(true);
    expect(hasText("profile.edit_profile")).toBe(false);
  });

  it("turns add friend into an icon only beside a discord handle", () => {
    const none: ProfileFriendship = { status: "none", onAdd: noop };
    render({ links: LINKS, friends: FRIENDS, onShare: noop, friendship: none });
    expect(hasText("profile.add_friend")).toBe(false);
    render({ friends: FRIENDS, onShare: noop, friendship: none });
    expect(hasText("profile.add_friend")).toBe(true);
    expect(hasText("profile.share")).toBe(false);
  });

  it("runs the matching action for each friendship state", () => {
    const onAdd = vi.fn();
    const onCancel = vi.fn();
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    render({ friendship: { status: "none", onAdd } });
    act(() => button("profile.add_friend")?.click());
    render({ friendship: { status: "sent", onCancel } });
    act(() => button("profile.request_sent")?.click());
    render({ friendship: { status: "received", onAccept, onDecline } });
    act(() => button("profile.request_accept")?.click());
    act(() => button("profile.request_decline")?.click());
    expect(
      [onAdd, onCancel, onAccept, onDecline].map((f) => f.mock.calls.length),
    ).toEqual([1, 1, 1, 1]);
  });

  it("names the friendship date and opens the remove menu", () => {
    const onRemove = vi.fn();
    render({
      friends: FRIENDS,
      links: LINKS,
      friendship: { status: "friends", since: "2026-11-21", onRemove },
    });
    const trigger = button("profile.friend_status");
    expect(trigger?.title).toContain("profile.friend_since");
    act(() => trigger?.click());
    const remove = [...document.querySelectorAll("button")].find((el) =>
      el.textContent?.includes("profile.friend_remove"),
    );
    expect(remove).toBeTruthy();
    act(() => remove?.click());
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("copies the discord username without @ when the discord pill is clicked", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render({ links: LINKS, friends: FRIENDS, onShare: noop, onEdit: noop });
    const pill = [...container.querySelectorAll("button")].find((el) =>
      el.textContent?.includes("@v0rt1s"),
    );
    expect(pill).toBeTruthy();
    act(() => pill?.click());
    expect(writeText).toHaveBeenCalledWith("v0rt1s");
  });
});
