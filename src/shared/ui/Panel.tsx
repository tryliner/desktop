import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib";

/** Top-level glass container: dialogs, popovers, floating sheets. */
export const PANEL_GLASS_CLASS =
  "rounded-panel bg-surface-glass backdrop-blur-2xl backdrop-saturate-150";

/** Quiet inset block inside a surface: bio text, grouped rows, empty states. */
export const PANEL_FILL_CLASS = "rounded-item bg-fill";

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "glass" | "fill";
}

/**
 * The two surfaces everything sits on (see docs/DESIGN.md): glass for
 * containers, fill for blocks inside them. Spacing stays with the caller.
 */
export default function Panel({
  variant = "fill",
  className,
  ...rest
}: PanelProps) {
  return (
    <div
      className={cn(
        variant === "glass" ? PANEL_GLASS_CLASS : PANEL_FILL_CLASS,
        className,
      )}
      {...rest}
    />
  );
}

/**
 * Track list panel under an entity hero (playlist, album, saved, local,
 * cached). As tall as its rows, a rounded block with the page's 24px under it;
 * a long list scrolls with the page and still ends above the mini player.
 */
export function ListPanel({
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mx-[24px] mt-[20px] mb-[24px] shrink-0 overflow-hidden rounded-[14px] bg-fill-subtle p-[4px]",
        className,
      )}
      {...rest}
    />
  );
}
