import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CursorFloat, FloatArrow } from "./CursorFloat";

interface TooltipTargetData {
  text: string;
}

// follows the pointer over its element, up and to its left (CursorFloat), trailing it smoothly
function GlobalTooltipPortal({ text }: TooltipTargetData) {
  return (
    <CursorFloat className="z-[9999]">
      <motion.div
        role="tooltip"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-[4px] border-0 bg-white px-2.5 py-1 text-caption font-medium text-[#18181b] shadow-lg shadow-black/12 whitespace-nowrap leading-tight select-none subpixel-antialiased dark:bg-[#1c1c1f] dark:text-white dark:shadow-xl dark:shadow-black/50 [[data-cover-glow=on]_&]:bg-white/60 dark:[[data-cover-glow=on]_&]:bg-black/45 [[data-cover-glow=on]_&]:backdrop-blur-[24px] [[data-cover-glow=on]_&]:backdrop-saturate-150 [[data-cover-glow=on]_&]:shadow-black/10 dark:[[data-cover-glow=on]_&]:shadow-black/25"
        style={{
          textRendering: "geometricPrecision",
        }}
      >
        {text}
        <FloatArrow fillClassName="fill-white dark:fill-[#1c1c1f] [[data-cover-glow=on]_&]:fill-white/60 dark:[[data-cover-glow=on]_&]:fill-black/45" />
      </motion.div>
    </CursorFloat>
  );
}

/**
 * Global lightweight tooltip manager:
 * 1. Proactively intercepts and neutralizes native HTML `title` attributes across the app,
 *    preventing Chromium's default OS tooltip from ever showing up.
 * 2. Displays a clean, custom, theme-consistent floating tooltip for `[title]` and `[data-tooltip]`.
 */
export function GlobalTooltip() {
  const [activeTooltip, setActiveTooltip] = useState<TooltipTargetData | null>(
    null,
  );
  const currentTargetRef = useRef<HTMLElement | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isWarmRef = useRef(false);
  const warmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearOpenTimer = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  };

  const close = () => {
    clearOpenTimer();
    currentTargetRef.current = null;
    setActiveTooltip(null);
    if (warmTimerRef.current) clearTimeout(warmTimerRef.current);
    warmTimerRef.current = setTimeout(() => {
      isWarmRef.current = false;
    }, 350);
  };

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined")
      return;

    // Helper to strip title attribute and store in data-tooltip
    const neutralizeElement = (el: HTMLElement) => {
      const raw = el.getAttribute("title");
      if (raw && raw.trim()) {
        const text = raw.trim();
        el.setAttribute("data-tooltip", text);
        if (!el.getAttribute("aria-label")) {
          el.setAttribute("aria-label", text);
        }
        el.removeAttribute("title");
      }
    };

    const neutralizeSubtree = (root: ParentNode) => {
      if (
        "getAttribute" in root &&
        (root as HTMLElement).hasAttribute("title")
      ) {
        neutralizeElement(root as HTMLElement);
      }
      const elements = root.querySelectorAll<HTMLElement>("[title]");
      for (let i = 0; i < elements.length; i++) {
        neutralizeElement(elements[i]);
      }
    };

    // Strip titles initially
    neutralizeSubtree(document.body);

    // Observe future DOM insertions or title mutations
    const observer = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        const mutation = mutations[i];
        if (mutation.type === "childList") {
          for (let j = 0; j < mutation.addedNodes.length; j++) {
            const node = mutation.addedNodes[j];
            if (node.nodeType === Node.ELEMENT_NODE) {
              neutralizeSubtree(node as HTMLElement);
            }
          }
        } else if (
          mutation.type === "attributes" &&
          mutation.attributeName === "title"
        ) {
          const el = mutation.target as HTMLElement;
          if (el.hasAttribute("title")) {
            neutralizeElement(el);
          }
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["title"],
    });

    const handlePointerOver = (e: PointerEvent) => {
      const rawTarget = e.target as HTMLElement | null;
      if (!rawTarget) return;

      // Immediately neutralize any title on hover (in case it wasn't stripped yet)
      const targetWithTitle = rawTarget.closest<HTMLElement>("[title]");
      if (targetWithTitle) {
        neutralizeElement(targetWithTitle);
      }

      const target = rawTarget.closest<HTMLElement>("[data-tooltip]");
      if (!target || target.closest("[data-no-tooltip]")) {
        return;
      }

      const tooltipText = target.getAttribute("data-tooltip");
      if (!tooltipText || !tooltipText.trim()) {
        return;
      }

      if (currentTargetRef.current === target) {
        return;
      }

      clearOpenTimer();
      currentTargetRef.current = target;

      const show = () => {
        if (currentTargetRef.current !== target) return;
        const rect = target.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;

        isWarmRef.current = true;
        setActiveTooltip({ text: tooltipText.trim() });
      };

      const delay = isWarmRef.current ? 40 : 250;
      openTimerRef.current = setTimeout(show, delay);
    };

    const handlePointerOut = (e: PointerEvent) => {
      const target = currentTargetRef.current;
      if (!target) return;
      const related = e.relatedTarget as Node | null;
      if (related && target.contains(related)) {
        return;
      }
      close();
    };

    const handlePointerDown = () => close();
    const handleScroll = () => close();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };

    document.addEventListener("pointerover", handlePointerOver, true);
    document.addEventListener("pointerout", handlePointerOut, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("blur", close);

    return () => {
      observer.disconnect();
      clearOpenTimer();
      if (warmTimerRef.current) clearTimeout(warmTimerRef.current);
      document.removeEventListener("pointerover", handlePointerOver, true);
      document.removeEventListener("pointerout", handlePointerOut, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("blur", close);
    };
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {activeTooltip && (
        <GlobalTooltipPortal key={activeTooltip.text} {...activeTooltip} />
      )}
    </AnimatePresence>,
    document.body,
  );
}

export default GlobalTooltip;
