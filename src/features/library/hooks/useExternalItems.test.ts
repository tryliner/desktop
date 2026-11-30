import { beforeEach, describe, expect, it, vi } from "vitest";
import { readScreenCache, writeScreenCache } from "@/shared/cache/screenCache";
import type { LibraryItemViewModel } from "../types";
import { forgetSavedItem, rememberSavedItem } from "./useExternalItems";

vi.mock("@/shared/api", () => ({
  api: { listSavedCollections: vi.fn() },
  getAuthSession: () => ({ user: { id: "user-1" } }),
  mediaUrl: (url: string) => url,
  toMaxQualityAvatarUrl: (url: string) => url,
}));

const KEY = "library:saved:playlist:user-1";

function saved(): LibraryItemViewModel[] | undefined {
  return readScreenCache<LibraryItemViewModel[]>(KEY)?.data;
}

describe("saved items before the server answers", () => {
  beforeEach(() => {
    writeScreenCache<LibraryItemViewModel[]>(KEY, []);
  });

  it("puts a saved playlist first with its snapshot", () => {
    rememberSavedItem({
      type: "playlist",
      id: "VLPL123",
      snapshot: {
        title: "Night Drive",
        author: "Someone",
        cover: { url: "https://covers.example/a.jpg" },
        trackCount: 12,
      },
    });
    const [item] = saved() ?? [];
    expect(item).toMatchObject({
      id: "VLPL123",
      title: "Night Drive",
      subtitle: "Someone",
      imageUrl: "https://covers.example/a.jpg",
      kind: "playlist",
      href: "/collection?type=playlist&id=VLPL123",
      isOwned: false,
    });
    expect(Date.now() - Date.parse(item.addedAt)).toBeLessThan(1000);
  });

  it("does not list the same playlist twice when saved again", () => {
    const input = {
      type: "playlist" as const,
      id: "VLPL123",
      snapshot: { title: "Night Drive" },
    };
    rememberSavedItem(input);
    rememberSavedItem(input);
    expect(saved()?.map((item) => item.id)).toEqual(["VLPL123"]);
  });

  it("drops a removed playlist right away", () => {
    rememberSavedItem({
      type: "playlist",
      id: "VLPL123",
      snapshot: { title: "Night Drive" },
    });
    forgetSavedItem("playlist", "VLPL123");
    expect(saved()).toEqual([]);
  });
});
