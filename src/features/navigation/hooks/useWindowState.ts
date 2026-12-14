import { useEffect, useState } from "react";

import { watchWindow } from "@/shared/host/host";
import type { WindowState } from "@/shared/host/generated/WindowState";

export interface WindowStateHookResult {
  isFullScreen: boolean;
  isMaximized: boolean;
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
  const [native, setNative] = useState<WindowState>();
  const [domFullscreen, setDomFullscreen] = useState(false);
  useEffect(() => watchWindow(setNative), []);
  const isMaximized = native?.maximized ?? false;
  const isFullScreen = native?.fullscreen || domFullscreen;
  const isEdgeToEdge = isFullScreen || isMaximized;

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
    const sync = () => setDomFullscreen(checkDomFullscreen());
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

  return { isFullScreen, isMaximized, isEdgeToEdge };
}

export default useWindowState;
