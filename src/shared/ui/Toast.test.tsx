import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { TOAST_PERSISTENT, ToastProvider, showToast, useToast } from "./Toast";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("framer-motion", () => {
  const cache: Record<string, any> = {};
  return {
    useMotionValue: (value: number) => ({ get: () => value, stop: () => {} }),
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

function ToastTester() {
  const { toast } = useToast();
  return (
    <div>
      <button
        data-testid="fire-toast-1"
        onClick={() =>
          toast("First Title", "info", {
            description: "First Description",
            action: { label: "Action 1", onClick: vi.fn() },
          })
        }
      >
        Fire 1
      </button>
      <button
        data-testid="fire-toast-2"
        onClick={() =>
          toast("Second Title", "success", {
            description: "Second Description",
            action: { label: "Action 2", onClick: vi.fn() },
          })
        }
      >
        Fire 2
      </button>
    </div>
  );
}

describe("Toast Batches & Stacking", () => {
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
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  });

  it("renders a single toast in the main slot", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <ToastTester />
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    await act(async () => {
      showToast("Playing track", "info", { description: "Artist - Song" });
    });

    expect(container.textContent).toContain("Playing track");
    expect(container.textContent).toContain("Artist - Song");
  });

  it("stacks multiple notifications as full cards in the batch deck instead of mock slabs", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <ToastTester />
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    const fire1 = container.querySelector(
      '[data-testid="fire-toast-1"]',
    ) as HTMLButtonElement;
    const fire2 = container.querySelector(
      '[data-testid="fire-toast-2"]',
    ) as HTMLButtonElement;

    // Fire first toast
    await act(async () => {
      fire1.click();
    });

    // Fire second toast to form a batch
    await act(async () => {
      fire2.click();
    });

    // Both notification cards must exist simultaneously in the DOM
    expect(container.textContent).toContain("Second Title");
    expect(container.textContent).toContain("First Title");
    expect(container.textContent).toContain("Action 1");
    expect(container.textContent).toContain("Action 2");

    // Check that top card has pointer-events-auto and background card has pointer-events-none
    const cards = container.querySelectorAll(".grid > div");
    expect(cards.length).toBe(2);

    const topCard = cards[0] as HTMLElement;
    const batchCard = cards[1] as HTMLElement;

    expect(topCard.className).toContain("pointer-events-auto");
    expect(batchCard.className).toContain("pointer-events-none");
  });

  it("promotes background batch card to main slot when top card action is triggered", async () => {
    const onAction2 = vi.fn();

    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    await act(async () => {
      showToast("First Title", "info", {
        description: "First Description",
      });
    });

    await act(async () => {
      showToast("Second Title", "success", {
        description: "Second Description",
        action: { label: "Dismiss Top", onClick: onAction2 },
      });
    });

    const actionBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "Dismiss Top",
    );
    expect(actionBtn).toBeDefined();

    await act(async () => {
      actionBtn?.click();
    });

    expect(onAction2).toHaveBeenCalledTimes(1);

    expect(container.textContent).toContain("First Title");
    expect(container.textContent).not.toContain("Second Title");
  });

  it("supports custom callable with checkmark and loader helper methods", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    // Checkmark variant
    await act(async () => {
      showToast.checkmark("Checkmark title");
    });
    expect(container.textContent).toContain("Checkmark title");

    // Loader variant
    await act(async () => {
      showToast.loader("Loader title", { description: "Processing..." });
    });
    expect(container.textContent).toContain("Loader title");
    expect(container.textContent).toContain("Processing...");
    // Loader has animate-spin spinner svg
    expect(container.querySelector(".animate-spin")).not.toBeNull();
  });

  it("supports custom icon and button option with balanced padding", async () => {
    const onButtonClick = vi.fn();

    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    // Card with button has pr-[5px] so top, bottom, and right padding all equal 5px
    await act(async () => {
      showToast("Custom card", {
        icon: <span data-testid="my-icon">★</span>,
        button: { label: "Undo", onClick: onButtonClick },
      });
    });

    expect(container.querySelector('[data-testid="my-icon"]')).not.toBeNull();
    const btn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "Undo",
    );
    expect(btn).toBeDefined();

    const card = container.querySelector(".grid > div") as HTMLElement;
    expect(card.className).toContain("pr-[5px]");
    expect(card.className).toContain("py-[5px]");
    expect(card.className).toContain("pl-[12px]");

    await act(async () => {
      btn?.click();
    });
    expect(onButtonClick).toHaveBeenCalledTimes(1);
  });

  it("maintains the same baseline height and width when there is no button", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    await act(async () => {
      showToast("Plain notification");
    });

    const card = container.querySelector(".grid > div") as HTMLElement;
    expect(card.className).toContain("min-h-[38px]");
    expect(card.style.minHeight).toBe("38px");
  });

  it("bridges active import jobs into the unified top-center notification deck", async () => {
    const { useImportStore } =
      await import("@/features/library/store/importStore");

    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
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

    // Clear import job
    await act(async () => {
      useImportStore.getState().reset();
    });
  });

  it("auto-clears multiple toasts sequentially without freezing when 3 or more are shown", async () => {
    vi.useFakeTimers();
    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <ToastProvider>
              <div>app</div>
            </ToastProvider>
          </MemoryRouter>,
        );
      });

      await act(async () => {
        showToast("Toast 1", "info", { duration: 1000 });
      });
      await act(async () => {
        vi.advanceTimersByTime(200);
        showToast("Toast 2", "info", { duration: 1000 });
      });
      await act(async () => {
        vi.advanceTimersByTime(200);
        showToast("Toast 3", "info", { duration: 1000 });
      });

      expect(container.textContent).toContain("Toast 1");
      expect(container.textContent).toContain("Toast 2");
      expect(container.textContent).toContain("Toast 3");

      await act(async () => {
        vi.advanceTimersByTime(400);
      });
      expect(container.textContent).not.toContain("Toast 1");
      expect(container.textContent).toContain("Toast 2");
      expect(container.textContent).toContain("Toast 3");

      await act(async () => {
        vi.advanceTimersByTime(350);
      });
      expect(container.textContent).not.toContain("Toast 2");
      expect(container.textContent).toContain("Toast 3");

      await act(async () => {
        vi.advanceTimersByTime(300);
      });
      expect(container.textContent).not.toContain("Toast 3");
    } finally {
      vi.useRealTimers();
    }
  });

  it("lets newer toasts expire over a permanent toast, which stays", async () => {
    vi.useFakeTimers();
    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <ToastProvider>
              <div>app</div>
            </ToastProvider>
          </MemoryRouter>,
        );
      });

      await act(async () => {
        showToast("Sticky loader", "loader", {
          id: "sticky-bottom",
          duration: 999999,
        });
      });
      await act(async () => {
        showToast("Transient 1", "info", { duration: 1000 });
      });

      expect(container.textContent).toContain("Sticky loader");
      expect(container.textContent).toContain("Transient 1");

      await act(async () => {
        vi.advanceTimersByTime(1050);
      });

      expect(container.textContent).toContain("Sticky loader");
      expect(container.textContent).not.toContain("Transient 1");

      await act(async () => {
        vi.advanceTimersByTime(60_000);
      });

      expect(container.textContent).toContain("Sticky loader");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps permanent toasts when the deck overflows, dropping the oldest timed ones", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    // 4 permanent + 4 timed is over the limit of 6: two timed ones go, no note does
    await act(async () => {
      for (let i = 1; i <= 4; i++) {
        showToast(`Note ${i}`, { id: `note-${i}`, duration: TOAST_PERSISTENT });
      }
      for (let i = 1; i <= 4; i++) {
        showToast(`Timed ${i}`, "info", { id: `timed-${i}` });
      }
    });
    await act(async () => {
      showToast.dismiss("timed-3");
      showToast.dismiss("timed-4");
    });
    // the deck draws three, newest on top
    expect(container.textContent).toContain("Note 4");
    expect(container.textContent).toContain("Note 2");
    expect(container.textContent).not.toContain("Timed");
    await act(async () => {
      showToast.dismiss("note-4");
    });
    expect(container.textContent).toContain("Note 1");
  });

  it("adds a button to a toast updated by id, and the button closes it", async () => {
    const accept = vi.fn();
    const closed = vi.fn();
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    const options = {
      id: "note",
      duration: TOAST_PERSISTENT,
      description: "Sent you a friend request",
      onDismiss: closed,
    };
    await act(async () => {
      showToast("Kira", options);
    });
    expect(container.querySelector("button")).toBeNull();

    await act(async () => {
      showToast("Kira", {
        ...options,
        action: { label: "Accept", onClick: accept },
      });
    });
    const button = container.querySelector("button");
    expect(button?.textContent).toBe("Accept");

    await act(async () => {
      button!.click();
    });
    expect(accept).toHaveBeenCalledTimes(1);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(container.textContent).not.toContain("Kira");
  });

  it("opens profile on toast click without dismissing the notification", async () => {
    const openProfile = vi.fn();
    const closed = vi.fn();
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <div>app</div>
          </ToastProvider>
        </MemoryRouter>,
      );
    });

    await act(async () => {
      showToast("Elden", {
        id: "note-profile",
        duration: TOAST_PERSISTENT,
        description: "Sent you a friend request",
        onClick: openProfile,
        onDismiss: closed,
      });
    });

    const profileButton = container.querySelector("button");
    expect(profileButton?.textContent).toContain("Elden");

    await act(async () => {
      profileButton!.click();
    });
    expect(openProfile).toHaveBeenCalledTimes(1);
    expect(closed).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Elden");
  });

  it("expires stacked toasts within the single toast duration of the newest top toast", async () => {
    vi.useFakeTimers();
    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <ToastProvider>
              <div>app</div>
            </ToastProvider>
          </MemoryRouter>,
        );
      });

      await act(async () => {
        showToast("Toast 1", "info", { duration: 3000 });
        showToast("Toast 2", "info", { duration: 3000 });
        showToast("Toast 3", "info", { duration: 3000 });
        showToast("Toast 4", "info", { duration: 3000 });
        showToast("Toast 5", "info", { duration: 3000 });
      });

      await act(async () => {
        vi.advanceTimersByTime(500);
        showToast("Toast 6", "info", { duration: 3000 });
      });

      expect(container.textContent).toContain("Toast 6");

      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      expect(container.textContent).not.toContain("Toast 1");

      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      expect(container.textContent).not.toContain("Toast 2");

      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      expect(container.textContent).not.toContain("Toast 3");

      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      expect(container.textContent).not.toContain("Toast 4");

      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      expect(container.textContent).not.toContain("Toast 5");

      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      expect(container.textContent).not.toContain("Toast 6");
    } finally {
      vi.useRealTimers();
    }
  });
});
