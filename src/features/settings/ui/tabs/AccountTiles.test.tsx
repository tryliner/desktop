import React, { act } from "react";
import { describe, it, expect, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { ExpandingAction } from "./AccountTiles";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("ExpandingAction", () => {
  it("arms on the first click and confirms on the second", async () => {
    const onConfirm = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <ExpandingAction
          icon={<i />}
          label="Sign out of other devices"
          confirmLabel="Sign out 13 more"
          onConfirm={onConfirm}
        />,
      );
    });
    const button = host.querySelector("button")!;
    const fire = async (type: string) =>
      act(async () => {
        button.dispatchEvent(new PointerEvent(type, { bubbles: false }));
      });
    await fire("pointerover");
    await act(async () => {
      button.click();
    });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-label")).toBe("Sign out 13 more");
    await act(async () => {
      button.click();
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
  });
});
