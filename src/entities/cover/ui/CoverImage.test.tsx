import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, Root } from "react-dom/client";
import CoverImage from "./CoverImage";
import { clearCoverRegistry } from "@/shared/cover/coverArt";
import { clearLocalCovers } from "@/shared/cover/coverLocal";

const DIRECT = "https://i1.sndcdn.com/artworks-abc-t500x500.jpg";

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

  // the first failure only drops cors, the second one is the real miss
  const failDirect = async () => {
    await fail();
    await fail();
  };

  it("tries the direct url again after a failure", async () => {
    await render();
    await failDirect();
    const failed = currentImg();
    await wait(999);
    expect(currentImg()).toBe(failed);
    await wait(1);
    expect(currentImg()).not.toBe(failed);
    expect(currentImg().src).toBe(DIRECT);
  });

  it("loads the cover on this computer when the direct url fails", async () => {
    const data = "data:image/jpeg;base64,cGl4ZWxz";
    const fetchCover = vi.fn(async () => data);
    window.linerElectron = {
      fetchCover,
    } as unknown as Window["linerElectron"];
    try {
      await render();
      await failDirect();
      expect(fetchCover).toHaveBeenCalledWith(DIRECT);
      expect(currentImg().getAttribute("src")).toBe(data);
    } finally {
      delete window.linerElectron;
    }
  });

  it("backs off between rounds and stops after the last one", async () => {
    await render();
    await fail();
    for (const delay of [1000, 5000, 20000]) {
      const failed = currentImg();
      await fail();
      await wait(delay - 1);
      expect(currentImg()).toBe(failed);
      await wait(1);
      expect(currentImg()).not.toBe(failed);
    }
    const last = currentImg();
    await fail();
    await wait(60000);
    expect(currentImg()).toBe(last);
  });
});
