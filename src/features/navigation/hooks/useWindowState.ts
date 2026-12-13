import { useEffect, useState } from "react";

export interface WindowStateHookResult {
  isFullScreen: boolean;
  isEdgeToEdge: boolean;
}

let activeWindowStateInstances = 0;

const checkDomFullscreen = (): boolean => {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.fullscreenElement ||
    (window.matchMedia?.("(display-mode: fullscreen)")?.matches ?? false),
  );
};

function syncBodyEdgeToEdge(isEdge: boolean) {
  if (typeof document === "undefined") return;
  if (isEdge) {
    document.body.setAttribute("data-edge-to-edge", "true");
    document.body.classList.remove("p-1");
    document.body.classList.add("p-0");
  } else {
    document.body.removeAttribute("data-edge-to-edge");
    document.body.classList.remove("p-0");
    document.body.classList.add("p-1");
  }
}

export function useWindowState(): WindowStateHookResult {
  const [isFullScreen, setIsFullScreen] = useState(false);
  const isEdgeToEdge = isFullScreen;

  useEffect(() => {
    activeWindowStateInstances++;
    syncBodyEdgeToEdge(isEdgeToEdge);

    return () => {
      activeWindowStateInstances--;
      if (activeWindowStateInstances === 0) {
        syncBodyEdgeToEdge(false);
      }
    };
  }, [isEdgeToEdge]);

  useEffect(() => {
    const sync = () => setIsFullScreen(checkDomFullscreen());
    sync();
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("resize", sync);
    const mediaQuery = window.matchMedia?.("(display-mode: fullscreen)");
    mediaQuery?.addEventListener?.("change", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("resize", sync);
      mediaQuery?.removeEventListener?.("change", sync);
    };
  }, []);

  return { isFullScreen, isEdgeToEdge };
}

export default useWindowState;
