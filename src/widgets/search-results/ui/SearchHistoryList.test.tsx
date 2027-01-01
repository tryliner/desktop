import React, { act } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createRoot } from "react-dom/client";
import { SearchHistoryList } from "./SearchHistoryList";
import { useSearchHistoryStore } from "@/shared/search/searchHistoryStore";

vi.mock("@/features/player/ui/SongCardWithMenu", () => ({
  default: ({ title, icon }: { title: string; icon?: React.ReactNode }) => (
    <div data-title={title}>{icon}</div>
  ),
}));

vi.mock("@/languages", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function renderHistory() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  await act(async () => {
    createRoot(host).render(
      <SearchHistoryList
        onSelectQuery={vi.fn()}
        onPlayTrack={vi.fn()}
        onNavigateItem={vi.fn()}
      />,
    );
  });
  return host;
}

describe("SearchHistoryList profiles", () => {
  beforeEach(() => {
    useSearchHistoryStore.getState().clearHistory();
  });

  it("shows the first letter of the name for a profile without an avatar", async () => {
    useSearchHistoryStore.getState().addItem({
      id: "u1",
      type: "profile",
      title: "Vovka",
      subtitle: "@yapper",
      coverUrl: "",
      itemData: { username: "yapper", displayName: "Vovka" },
    });

    const host = await renderHistory();

    expect(host.querySelector('[data-title="Vovka"]')!.textContent).toBe("V");
  });

  it("skips the at sign for a saved entry that only has a handle title", async () => {
    useSearchHistoryStore.getState().addItem({
      id: "u2",
      type: "profile",
      title: "@yapper",
    });

    const host = await renderHistory();

    expect(host.querySelector('[data-title="@yapper"]')!.textContent).toBe("Y");
  });

  it("shows the avatar image when the profile has one", async () => {
    useSearchHistoryStore.getState().addItem({
      id: "u3",
      type: "profile",
      title: "Anh",
      coverUrl: "https://example.test/a.png",
      itemData: { username: "justin", displayName: "Anh" },
    });

    const host = await renderHistory();

    expect(host.querySelector("img")!.getAttribute("src")).toBe(
      "https://example.test/a.png",
    );
  });
});
