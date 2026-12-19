import { animate } from "framer-motion";
import { useEffect, useState } from "react";

const SHOW = { type: "spring", stiffness: 260, damping: 17 } as const;
const HIDE = { type: "spring", stiffness: 260, damping: 30 } as const;

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const chromeShown = () =>
  document.documentElement.dataset.fsChrome === "visible" ? 1 : 0;

export function useChromeProgress(enabled = true) {
  const [progress, setProgress] = useState(() => (enabled ? chromeShown() : 1));

  useEffect(() => {
    if (!enabled) {
      setProgress(1);
      return;
    }
    const root = document.documentElement;
    let value = chromeShown();
    let target = value;
    let controls: ReturnType<typeof animate> | undefined;
    const sync = () => {
      const next = chromeShown();
      if (next === target) return;
      target = next;
      controls?.stop();
      if (reducedMotion()) {
        value = next;
        setProgress(next);
        return;
      }
      controls = animate(value, next, {
        ...(next ? SHOW : HIDE),
        onUpdate: (v) => {
          value = v;
          setProgress(v);
        },
      });
    };
    setProgress(value);
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-fs-chrome"],
    });
    return () => {
      observer.disconnect();
      controls?.stop();
    };
  }, [enabled]);

  return progress;
}
