// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TextRoll from "./TextRoll";

let host: HTMLDivElement;
let root: Root;
const animations: { onfinish?: () => void; cancel: () => void }[] = [];
const animate = vi.fn(() => {
  const animation = { cancel: vi.fn() };
  animations.push(animation);
  return animation;
});

function finishRoll() {
  for (const animation of animations.splice(0)) animation.onfinish?.();
}

beforeEach(() => {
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
  animate.mockClear();
  animations.length = 0;
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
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
  expect(animate).toHaveBeenCalledTimes(4);
  const title = host.querySelector("p")!;
  expect(title.textContent).toBe("new!");
  expect(title.childElementCount).toBe(0);
  expect(animate.mock.contexts).toContain(title);
  expect(title.parentElement?.style.opacity).toBe("");
  finishRoll();
  expect(host.querySelector("p")).toBe(title);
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
  const first = animations.splice(0);
  show("c", "three");
  expect(first[2].cancel).toHaveBeenCalled();
  expect(first[3].cancel).toHaveBeenCalled();
  expect(host.textContent).toBe("threeartisttwoartist");
  for (const animation of first) animation.onfinish?.();
  expect(host.textContent).toBe("threeartisttwoartist");
  finishRoll();
  expect(host.textContent).toBe("threeartist");
});

it("keeps keyboard focus on the title when the track changes", () => {
  const render = (id: string) =>
    act(() =>
      root.render(
        <TextRoll id={id}>
          <p>
            <span role="button" tabIndex={0}>
              {id}
            </span>
          </p>
        </TextRoll>,
      ),
    );
  render("one");
  const title = host.querySelector("span")!;
  title.focus();
  render("two");
  expect(document.activeElement).toBe(title);
  expect(title.textContent).toBe("two");
});
