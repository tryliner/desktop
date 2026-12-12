import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, Root } from "react-dom/client";
import CoverImage from "./CoverImage";
import { clearCoverRegistry } from "@/shared/cover/coverArt";
import { clearLocalCovers } from "@/shared/cover/coverLocal";

const DIRECT = "https://i1.sndcdn.com/artworks-abc-t500x500.jpg";
const PROXY = "https://covers.tryliner.fun/c/";

describe("CoverImage recovery", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    clearCoverRegistry();
    clearLocalCovers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  const currentImg = () => container.querySelector("img") as HTMLImageElement;

  const fail = async () => {
    await act(async () => {
      currentImg().dispatchEvent(new Event("error"));
      await vi.advanceTimersByTimeAsync(0);
    });
  };

  const wait = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };

  const render = async () => {
    await act(async () => {
      root.render(<CoverImage src={DIRECT} fill />);
    });
  };

  const failDirectThenProxy = async () => {
    await fail();
    await fail();
    expect(currentImg().src.startsWith(PROXY)).toBe(true);
    await fail();
  };

  it("returns to the direct url when the proxy is down too", async () => {
    await render();
    await failDirectThenProxy();
    await wait(1000);
    expect(currentImg().src).toBe(DIRECT);
  });

  it("loads the cover on this computer when the direct and proxy urls fail", async () => {
    const data = "data:image/jpeg;base64,cGl4ZWxz";
    const fetchCover = vi.fn(async () => data);
    window.linerElectron = {
      fetchCover,
      signCoverUrl: async () => "signed",
    } as unknown as Window["linerElectron"];
    try {
      await render();
      await failDirectThenProxy();
      expect(fetchCover).toHaveBeenCalledWith(DIRECT);
      expect(currentImg().getAttribute("src")).toBe(data);
    } finally {
      delete window.linerElectron;
    }
  });

  it("backs off between rounds and stops after the last one", async () => {
    await render();
    for (const delay of [1000, 5000, 20000]) {
      await failDirectThenProxy();
      await wait(delay - 1);
      expect(currentImg().src.startsWith(PROXY)).toBe(true);
      await wait(1);
      expect(currentImg().src).toBe(DIRECT);
    }
    await failDirectThenProxy();
    await wait(60000);
    expect(currentImg().src.startsWith(PROXY)).toBe(true);
  });
});
