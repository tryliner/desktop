import React, { act } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/shared/ui/Toast";
import { ProviderSignInButtons } from "./ProviderSignInButtons";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mockStart = vi.fn();
const mockCancel = vi.fn();
const mockConnect = vi.fn();
const mockFinishSignUp = vi.fn();

let mockState: {
  waitingFor: "google" | "discord" | null;
  starting: "google" | "discord" | null;
  error:
    | "cancelled"
    | "expired"
    | "failed"
    | "not_configured"
    | "blocked"
    | "offline"
    | null;
  link: null;
  signUp: null;
};

vi.mock("../hooks/useProviderSignIn", () => ({
  useProviderSignIn: () => ({
    ...mockState,
    start: mockStart,
    connect: mockConnect,
    finishSignUp: mockFinishSignUp,
    cancel: mockCancel,
  }),
}));

vi.mock("@/languages", () => {
  const strings: Record<string, string> = {
    "login.providers.or": "or",
    "login.providers.waiting": "Finish signing in in your browser.",
    "login.providers.errors.cancelled": "Sign-in was cancelled in the browser",
    "common.cancel": "Cancel",
  };
  return {
    useTranslation: () => ({
      locale: "en",
      t: (key: string) => strings[key] ?? key,
    }),
  };
});

vi.mock("framer-motion", () => ({
  useMotionValue: (value: number) => ({
    get: () => value,
    stop: () => {},
    set: () => {},
    jump: () => {},
    on: () => () => {},
  }),
  animate: () => ({ stop: () => {} }),
  useIsPresent: () => true,
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  motion: {
    div: React.forwardRef<HTMLDivElement, Record<string, unknown>>(
      ({ children, className, style, ...rest }, ref) => {
        const clean: Record<string, unknown> = { ...rest };
        delete clean.layout;
        delete clean.initial;
        delete clean.animate;
        delete clean.exit;
        delete clean.transition;
        delete clean.drag;
        delete clean.dragConstraints;
        delete clean.dragElastic;
        delete clean.onDragStart;
        delete clean.onDragEnd;
        return (
          <div
            ref={ref}
            className={className as string | undefined}
            style={style as React.CSSProperties | undefined}
            {...(clean as React.HTMLAttributes<HTMLDivElement>)}
          >
            {children as React.ReactNode}
          </div>
        );
      },
    ),
  },
}));

describe("ProviderSignInButtons", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    mockState = {
      waitingFor: null,
      starting: null,
      error: null,
      link: null,
      signUp: null,
    };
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

  function renderButtons(tick = 0) {
    return act(async () => {
      root.render(
        <MemoryRouter>
          <ToastProvider>
            <ProviderSignInButtons
              key={0}
              disabled={tick === -1}
              onSignedIn={vi.fn()}
            />
          </ToastProvider>
        </MemoryRouter>,
      );
    });
  }

  it("shows waiting state in a toast with cancel action instead of inline text", async () => {
    await renderButtons(0);
    mockState.waitingFor = "google";
    await renderButtons(1);

    const toastRoot = container.querySelector("[data-toast]");
    expect(toastRoot?.textContent).toContain("Google");
    expect(toastRoot?.textContent).toContain(
      "Finish signing in in your browser.",
    );
    expect(toastRoot?.textContent).toContain("Cancel");

    const inlineCancel = Array.from(container.querySelectorAll("button")).find(
      (btn) => !btn.closest("[data-toast]") && btn.textContent === "Cancel",
    );
    expect(inlineCancel).toBeUndefined();

    const toastCancel = Array.from(
      toastRoot?.querySelectorAll("button") ?? [],
    ).find((btn) => btn.textContent?.includes("Cancel"));
    expect(toastCancel).toBeDefined();

    await act(async () => {
      toastCancel?.click();
    });
    expect(mockCancel).toHaveBeenCalledTimes(1);
  });

  it("dismisses waiting toast and shows error toast when provider sign-in fails", async () => {
    await renderButtons(0);
    mockState.waitingFor = "discord";
    await renderButtons(1);
    expect(container.querySelector("[data-toast]")?.textContent).toContain(
      "Finish signing in in your browser.",
    );

    mockState.waitingFor = null;
    mockState.error = "cancelled";
    await renderButtons(2);

    const toastText = container.querySelector("[data-toast]")?.textContent;
    expect(toastText).not.toContain("Finish signing in in your browser.");
    expect(toastText).toContain("Sign-in was cancelled in the browser");
  });
});
