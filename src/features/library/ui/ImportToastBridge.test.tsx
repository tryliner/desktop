import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/shared/ui";
import { useImportStore } from "../store/importStore";
import { ImportToastBridge } from "./ImportToastBridge";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("framer-motion", () => {
  const cache: Record<string, any> = {};
  return {
    useMotionValue: (value: number) => ({
      get: () => value,
      stop: () => {},
      set: () => {},
      jump: () => {},
      on: () => () => {},
    }),
    animate: () => ({ stop: () => {} }),
    useIsPresent: () => true,
    AnimatePresence: ({ children }: any) => <>{children}</>,
    motion: new Proxy(
      {},
      {
        get: (_target, prop: string) => {
          if (!cache[prop]) {
            cache[prop] = React.forwardRef(
              ({ children, className, style, ...props }: any, ref: any) => {
                const cleanProps = { ...props };
                delete cleanProps.layout;
                delete cleanProps.initial;
                delete cleanProps.animate;
                delete cleanProps.exit;
                delete cleanProps.transition;
                delete cleanProps.whileHover;
                delete cleanProps.whileTap;
                delete cleanProps.whileDrag;
                return React.createElement(
                  prop,
                  { ref, className, style, ...cleanProps },
                  children,
                );
              },
            );
          }
          return cache[prop];
        },
      },
    ),
  };
});

describe("ImportToastBridge", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("bridges active import jobs into the unified top-center notification deck", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider bridges={[ImportToastBridge]}>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    await act(async () => {
      useImportStore.setState({
        job: {
          id: "job-123",
          source: "spotify",
          sourceUrl: "https://open.spotify.com/playlist/test",
          status: "running",
          requiresDecision: false,
          result: { imported: 15, total: 30, skipped: 0 },
          createdAt: new Date().toISOString(),
        },
      });
    });

    const card = container.querySelector(".grid > div");
    expect(card).toBeDefined();
    expect(card?.textContent).toContain("15");
    expect(card?.textContent).toContain("30");

    await act(async () => {
      useImportStore.getState().reset();
    });
  });
});
