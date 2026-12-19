import { useEffect } from "react";

export const CHROME_IDLE_MS = 3000;

const chromeInUse = () =>
  Array.from(document.querySelectorAll(".fs-chrome")).some(
    (el) => el.matches(":hover") || el.querySelector(":focus-visible"),
  );

export function useAutoHideChrome() {
  useEffect(() => {
    const root = document.documentElement;
    let timer: number | undefined;
    const hide = () => {
      if (chromeInUse()) {
        timer = window.setTimeout(hide, CHROME_IDLE_MS);
        return;
      }
      delete root.dataset.fsChrome;
    };
    const show = () => {
      root.dataset.fsChrome = "visible";
      window.clearTimeout(timer);
      timer = window.setTimeout(hide, CHROME_IDLE_MS);
    };
    show();
    window.addEventListener("pointermove", show, { passive: true });
    window.addEventListener("pointerdown", show, {
      passive: true,
      capture: true,
    });
    window.addEventListener("keydown", show);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", show);
      window.removeEventListener("pointerdown", show, { capture: true });
      window.removeEventListener("keydown", show);
      delete root.dataset.fsChrome;
    };
  }, []);
}
