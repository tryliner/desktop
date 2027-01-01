// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TextRoll from "./TextRoll";

let host: HTMLDivElement;
let root: Root;
const animate = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  animate.mockReset();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const show = (id: string, title: string) =>
  act(() =>
    root.render(
      <TextRoll id={id}>
        <p>{title}</p>
        <p>artist</p>
      </TextRoll>,
    ),
  );

it("rolls both titles and leaves only the new one", () => {
  show("a", "old");
  expect(animate).not.toHaveBeenCalled();
  show("b", "new!");
  expect(host.textContent).toContain("old");
  expect(animate).toHaveBeenCalledTimes(3 + 6 + 4 + 6);
  act(() => vi.advanceTimersByTime(400));
  expect(host.textContent).toBe("new!artist");
});

it("just updates the text while the track stays", () => {
  show("a", "old");
  show("a", "fixed");
  expect(animate).not.toHaveBeenCalled();
  expect(host.textContent).toBe("fixedartist");
});

it("survives a second change in the middle of the first", () => {
  show("a", "one");
  show("b", "two");
  show("c", "three");
  act(() => vi.advanceTimersByTime(400));
  expect(host.textContent).toBe("threeartist");
});
