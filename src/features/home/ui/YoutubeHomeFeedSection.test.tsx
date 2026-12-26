import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { YoutubeHomeFeedShelf } from "@/shared/youtube";
import { clearScreenCache } from "@/shared/cache/screenCache";

const fetchHomeFeedMock = vi.hoisted(() => vi.fn());

vi.mock("@/languages", () => ({
  useTranslation: () => ({
    t: (key: string) =>
      key === "home.fromYourYoutube" ? "From your YouTube" : key,
  }),
}));

vi.mock("@/shared/youtube", async () => {
  const actual =
    await vi.importActual<typeof import("@/shared/youtube")>(
      "@/shared/youtube",
    );
  return {
    ...actual,
    fetchYoutubeAccountHomeFeed: fetchHomeFeedMock,
  };
});

vi.mock("./PopularTracksSection", () => ({
  default: ({
    title,
    items,
  }: {
    title: string;
    items: Array<{ type: string; item: { id: string; title: string } }>;
  }) => (
    <section data-testid="youtube-home-feed">
      <h2>{title}</h2>
      <ul>
        {items.map((entry) => (
          <li key={`${entry.type}:${entry.item.id}`}>
            {`${entry.type}:${entry.item.title}`}
          </li>
        ))}
      </ul>
    </section>
  ),
}));

import { toPopularHomeItem } from "../hooks/useYoutubeHomeFeed";
import YoutubeHomeFeedSection from "./YoutubeHomeFeedSection";

const sampleShelves: YoutubeHomeFeedShelf[] = [
  {
    title: "Quick picks",
    items: [
      {
        type: "track",
        track: {
          id: "trk1",
          title: "Instant Crush",
          artists: [{ id: "UCdaft", name: "Daft Punk" }],
          durationMs: 337000,
          cover: { url: "https://example.com/t.jpg", width: 512, height: 512 },
        },
      },
      {
        type: "album",
        id: "MPREb_ram",
        title: "Random Access Memories",
        artists: [{ id: "UCdaft", name: "Daft Punk" }],
        cover: { url: "https://example.com/a.jpg", width: 512, height: 512 },
      },
      {
        type: "playlist",
        id: "PLmix",
        title: "Electronic Essentials",
        author: "YouTube Music",
      },
    ],
  },
];

describe("YoutubeHomeFeedSection", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    clearScreenCache();
    fetchHomeFeedMock.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.removeChild(container);
  });

  it("renders recommended tracks, albums, and playlists under From your YouTube", async () => {
    fetchHomeFeedMock.mockResolvedValue(sampleShelves);

    await act(async () => {
      root.render(<YoutubeHomeFeedSection sessionKey="session-1" />);
    });

    expect(container.textContent).toContain("From your YouTube");
    expect(container.textContent).toContain("track:Instant Crush");
    expect(container.textContent).toContain("album:Random Access Memories");
    expect(container.textContent).toContain("playlist:Electronic Essentials");
  });

  it("renders nothing when the YouTube home feed is empty", async () => {
    fetchHomeFeedMock.mockResolvedValue([]);

    await act(async () => {
      root.render(<YoutubeHomeFeedSection sessionKey="session-empty" />);
    });

    expect(container.textContent).toBe("");
  });

  it("maps album and playlist items with fallback owner cleanly", () => {
    const playlist = toPopularHomeItem({
      type: "playlist",
      id: "PL1",
      title: "Focus",
    });
    expect(playlist).toMatchObject({
      type: "playlist",
      item: { id: "PL1", title: "Focus", owner: "YouTube Music" },
    });
  });
});
