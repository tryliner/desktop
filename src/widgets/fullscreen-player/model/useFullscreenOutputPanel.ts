import { useEffect, useRef, useState } from "react";
import {
  NO_PLACEMENT,
  POPUP_WIDTH,
  type PopupPlacement,
} from "@/features/player";

const GAP = 12;
type Panel = "output" | "eq" | "speed";

function placementOver(anchor: HTMLElement, root: HTMLElement): PopupPlacement {
  const button = anchor.getBoundingClientRect();
  const row = root.getBoundingClientRect();
  const left = Math.round((row.width - POPUP_WIDTH) / 2);
  const bottom = row.height + GAP;
  return {
    style: { left, bottom },
    from: {
      left: button.left - row.left - left,
      bottom: row.bottom - button.bottom - bottom,
      width: button.width,
      height: button.height,
    },
  };
}

export function useFullscreenOutputPanel(enabled: Record<Panel, boolean>) {
  const [open, setOpen] = useState<Panel | null>(null);
  const [placement, setPlacement] = useState(NO_PLACEMENT);
  const root = useRef<HTMLDivElement>(null);

  const toggle = (panel: Panel) => (event: React.MouseEvent<HTMLElement>) => {
    if (open !== panel && root.current)
      setPlacement(placementOver(event.currentTarget, root.current));
    setOpen(open === panel ? null : panel);
  };

  const available = open !== null && enabled[open];
  useEffect(() => {
    if (open && !available) setOpen(null);
  }, [open, available]);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(null);
    };
    document.addEventListener("mousedown", away, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("mousedown", away, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return {
    root,
    open: available ? open : null,
    placement,
    toggle,
    close: () => setOpen(null),
  };
}
