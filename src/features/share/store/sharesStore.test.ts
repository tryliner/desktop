import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Share } from "@/shared/contracts";
import { selectWaitingShares, useSharesStore } from "./sharesStore";

const { listShares, dismissShare } = vi.hoisted(() => ({
  listShares: vi.fn(),
  dismissShare: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/shared/api", () => ({ api: { listShares, dismissShare } }));

const share = (id: string, createdAt = "2026-12-25T10:00:00Z"): Share => ({
  id,
  kind: "track",
  itemId: `track-${id}`,
  title: id,
  subtitle: null,
  artworkUrl: null,
  actor: { id: "u1", username: "mira", displayName: "Mira", avatarUrl: null },
  createdAt,
});

const waiting = () =>
  selectWaitingShares(useSharesStore.getState()).map(({ id }) => id);

describe("sharesStore", () => {
  beforeEach(() => {
    dismissShare.mockClear();
    useSharesStore.getState().reset();
  });

  it("hides a tucked pile without closing it and shows what comes next", () => {
    const store = useSharesStore.getState();
    store.receive(share("a"));
    store.receive(share("b"));
    store.tuckAll();
    expect(waiting()).toEqual([]);
    expect(dismissShare).not.toHaveBeenCalled();

    store.receive(share("c"));
    expect(waiting()).toEqual(["c"]);
    expect(useSharesStore.getState().freshId).toBe("c");
  });

  it("shows a tucked share again when it is sent once more", () => {
    const store = useSharesStore.getState();
    store.receive(share("a"));
    store.tuckAll();
    store.receive(share("a", "2026-12-25T11:00:00Z"));
    expect(waiting()).toEqual(["a"]);
  });

  it("closes only what is on screen", async () => {
    const store = useSharesStore.getState();
    store.receive(share("a"));
    store.tuckAll();
    store.receive(share("b"));
    store.closeAll();
    expect(dismissShare.mock.calls).toEqual([["b"]]);
  });

  it("does not bring a closed share back on reload", async () => {
    const store = useSharesStore.getState();
    store.receive(share("a"));
    await store.close("a");
    listShares.mockResolvedValue({ items: [share("a"), share("b")] });
    await store.load();
    expect(waiting()).toEqual(["b"]);
  });
});
