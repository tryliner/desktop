import React, { act } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import {
  TOAST_PERSISTENT,
  ToastProvider,
  dismissToast,
  showToast,
  useToast,
} from "./Toast";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("framer-motion", () => {
  const cache: Record<string, any> = {};
  return {
    useMotionValue: (value: number) => ({
      get: () => value,
      stop: () => {},
      jump: () => {},
      isAnimating: () => false,
      on: () => () => {},
    }),
    useIsPresent: () => true,
    animate: () => {},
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

    await act(async () => {
      fire1.click();
    });

    await act(async () => {
      fire2.click();
    });

    expect(container.textContent).toContain("Second Title");
    expect(container.textContent).toContain("First Title");
    expect(container.textContent).toContain("Action 1");
    expect(container.textContent).toContain("Action 2");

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

    await act(async () => {
      showToast.checkmark("Checkmark title");
    });
    expect(container.textContent).toContain("Checkmark title");

    await act(async () => {
      showToast.loader("Loader title", { description: "Processing..." });
    });
    expect(container.textContent).toContain("Loader title");
    expect(container.textContent).toContain("Processing...");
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

    const row = btn!.parentElement!.parentElement!;
    expect(row.className).toContain("pr-[5px]");
    expect(row.className).toContain("pl-[12px]");

    await act(async () => {
      btn?.click();
    });
    expect(onButtonClick).toHaveBeenCalledTimes(1);
  });

  it("dismisses a toast shown by id from outside the tree", async () => {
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
      showToast("Removable", "info", { id: "removable" });
    });
    expect(container.textContent).toContain("Removable");

    await act(async () => {
      dismissToast("removable");
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(container.textContent).not.toContain("Removable");
  });

  it("drops toasts while no provider is mounted", () => {
    expect(() => showToast("Nobody listens")).not.toThrow();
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

    const row = container.querySelector(".grid > div .flex") as HTMLElement;
    expect(row.className).toContain("h-[40px]");
    expect(row.className).toContain("pr-[14px]");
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

  it("keeps a toast whose action asks for it and swaps in its panel", async () => {
    const opened = vi.fn();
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
      id: "pile",
      duration: TOAST_PERSISTENT,
      onDismiss: closed,
      actions: [{ label: "View", keep: true, onClick: opened }],
    };
    await act(async () => {
      showToast("12 new", options);
    });
    await act(async () => {
      container.querySelector("button")!.click();
    });
    expect(opened).toHaveBeenCalledTimes(1);
    expect(closed).not.toHaveBeenCalled();
    expect(container.textContent).toContain("12 new");

    await act(async () => {
      showToast("12 new", { ...options, panel: <p>All of them</p> });
    });
    expect(container.textContent).toContain("All of them");
    expect(container.querySelector("[data-toast-panel]")).not.toBeNull();

    await act(async () => {
      showToast("Copied", "checkmark");
    });
    expect(container.textContent).toContain("Copied");
    expect(container.textContent).toContain("All of them");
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
