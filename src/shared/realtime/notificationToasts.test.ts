import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Notification } from "@/shared/contracts";
import {
  actorName,
  notificationTextKey,
  planBacklogToasts,
  readToastedUpTo,
  writeToastedUpTo,
} from "./notificationToasts";

function note(id: number, overrides: Partial<Notification> = {}): Notification {
  return {
    id: `n${id}`,
    kind: "friend_request",
    actor: {
      id: `u${id}`,
      username: `user${id}`,
      displayName: `User ${id}`,
      avatarUrl: null,
    },
    readAt: null,
    createdAt: `2026-11-2${id}T10:00:00.000Z`,
    ...overrides,
  };
}

describe("planBacklogToasts", () => {
  it("has nothing to say when everything was read or already toasted", () => {
    expect(planBacklogToasts([], null)).toEqual({ kind: "none" });
    expect(
      planBacklogToasts(
        [note(1, { readAt: "2026-11-21T11:00:00.000Z" })],
        null,
      ),
    ).toEqual({ kind: "none" });
    expect(planBacklogToasts([note(1)], note(1).createdAt)).toEqual({
      kind: "none",
    });
  });

  it("toasts each missed notification, oldest first", () => {
    const plan = planBacklogToasts([note(3), note(1), note(2)], null);
    expect(plan.kind).toBe("each");
    expect(plan.kind === "each" && plan.items.map((i) => i.id)).toEqual([
      "n1",
      "n2",
      "n3",
    ]);
  });

  it("skips what an earlier toast already covered", () => {
    const plan = planBacklogToasts(
      [note(1), note(2), note(3)],
      note(2).createdAt,
    );
    expect(plan.kind === "each" && plan.items.map((i) => i.id)).toEqual(["n3"]);
  });

  it("folds a pile into one summary", () => {
    const plan = planBacklogToasts([note(1), note(2), note(3), note(4)], null);
    expect(plan).toMatchObject({ kind: "summary", count: 4 });
  });
});

describe("toasted marker", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is kept per account and only moves forward", () => {
    expect(readToastedUpTo("a")).toBeNull();
    writeToastedUpTo("a", "2026-11-22T10:00:00.000Z");
    writeToastedUpTo("a", "2026-11-21T10:00:00.000Z");
    writeToastedUpTo("b", "2026-11-20T10:00:00.000Z");
    expect(readToastedUpTo("a")).toBe("2026-11-22T10:00:00.000Z");
    expect(readToastedUpTo("b")).toBe("2026-11-20T10:00:00.000Z");
  });
});

describe("texts", () => {
  it("names the person, with a fallback", () => {
    expect(actorName(note(1), "Someone")).toBe("User 1");
    const nameless = note(2, {
      actor: { id: "x", username: "kira", displayName: null, avatarUrl: null },
    });
    expect(actorName(nameless, "Someone")).toBe("@kira");
    const anonymous = note(3, {
      actor: { id: "x", username: null, displayName: " ", avatarUrl: null },
    });
    expect(actorName(anonymous, "Someone")).toBe("Someone");
  });

  it("picks the text by kind", () => {
    expect(notificationTextKey("friend_request")).toBe(
      "notifications.friend_request",
    );
    expect(notificationTextKey("friend_accepted")).toBe(
      "notifications.friend_accepted",
    );
  });
});
