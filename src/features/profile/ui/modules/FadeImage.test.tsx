// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FadeImage } from "./FadeImage";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setNaturalSize(img: object, width: number, height: number) {
  Object.defineProperties(img, {
    naturalWidth: { configurable: true, value: width },
    naturalHeight: { configurable: true, value: height },
  });
}

function render(src: string) {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(<FadeImage src={src} />));
  return { root, img: container.querySelector("img") as HTMLImageElement };
}

describe("FadeImage", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["crops the bars of a 4:3 video thumbnail", 480, 360, true],
    ["leaves square artwork alone", 512, 512, false],
  ])("%s", (_name, width, height, zoomed) => {
    const { root, img } = render("cover.jpg");
    setNaturalSize(img, width, height);
    act(() => {
      img.dispatchEvent(new Event("load"));
    });

    expect(img.classList.contains("scale-[1.34]")).toBe(zoomed);
    act(() => root.unmount());
  });

  it("crops a thumbnail the browser already had cached", () => {
    const proto = HTMLImageElement.prototype;
    vi.spyOn(proto, "complete", "get").mockReturnValue(true);
    vi.spyOn(proto, "naturalWidth", "get").mockReturnValue(480);
    vi.spyOn(proto, "naturalHeight", "get").mockReturnValue(360);
    const { root, img } = render("cover.jpg");

    expect(img.classList.contains("scale-[1.34]")).toBe(true);
    act(() => root.unmount());
  });
});
